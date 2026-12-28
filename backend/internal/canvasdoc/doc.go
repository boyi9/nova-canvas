// Package canvasdoc 提供画布文档（Project.CanvasData）的解析与图元级增删改查。
//
// 画布是一个 JSON 文档：{"version": N, "elements": [{"id","type",...}], ...其余画布级字段}。
// version 由服务端自增维护，配合保存接口的 if_version 参数实现乐观锁；
// 未识别的字段（background、viewport 等前端扩展）一律透传保存，
// 保证保存/加载之间不会丢失前端私有字段。
package canvasdoc

import (
	"bytes"
	"encoding/json"
	"errors"

	"github.com/google/uuid"
)

// MaxBytes 限制单个画布文档的最大字节数，防止超大请求拖垮数据库。
const MaxBytes = 2 << 20 // 2MB

var (
	// ErrTooLarge 画布文档超过大小上限。
	ErrTooLarge = errors.New("canvas document exceeds size limit")
	// ErrInvalidJSON 画布文档不是合法 JSON 对象。
	ErrInvalidJSON = errors.New("canvas document is not valid JSON")
	// ErrDuplicateElem 新建图元时 id 已存在。
	ErrDuplicateElem = errors.New("element id already exists")
	// ErrInvalidElem 图元缺少非空 type，或 type 被更新为非法值。
	ErrInvalidElem = errors.New("element requires a non-empty type")
)

// Document 是画布文档的内存表示。extra 保存除 version/elements 外的画布级字段。
type Document struct {
	Version  int
	Elements []*Element
	extra    map[string]any
}

// Element 是画布图元。id/type 为服务端关心的一等字段，其余属性原样保留。
type Element struct {
	ID    string
	Type  string
	props map[string]any
}

// Parse 把存储中的画布文本解析为 Document。空串/null 视为空画布。
func Parse(data []byte) (*Document, error) {
	if len(data) > MaxBytes {
		return nil, ErrTooLarge
	}
	doc := &Document{Elements: []*Element{}, extra: map[string]any{}}
	trimmed := bytes.TrimSpace(data)
	if len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null")) {
		return doc, nil
	}

	var raw map[string]any
	if err := json.Unmarshal(trimmed, &raw); err != nil {
		return nil, ErrInvalidJSON
	}

	if v, ok := raw["version"].(float64); ok {
		doc.Version = int(v)
	}
	switch els := raw["elements"].(type) {
	case nil:
	case []any:
		for _, item := range els {
			m, ok := item.(map[string]any)
			if !ok {
				return nil, ErrInvalidJSON
			}
			doc.Elements = append(doc.Elements, NewElement(m))
		}
	default:
		return nil, ErrInvalidJSON
	}
	for k, v := range raw {
		if k != "version" && k != "elements" {
			doc.extra[k] = v
		}
	}
	return doc, nil
}

// Bytes 序列化文档，超限时返回 ErrTooLarge。
func (d *Document) Bytes() ([]byte, error) {
	data, err := json.Marshal(d.Map())
	if err != nil {
		return nil, err
	}
	if len(data) > MaxBytes {
		return nil, ErrTooLarge
	}
	return data, nil
}

// Map 返回文档的完整 map 表示（extra + version + elements）。
func (d *Document) Map() map[string]any {
	m := make(map[string]any, len(d.extra)+2)
	for k, v := range d.extra {
		m[k] = v
	}
	m["version"] = d.Version
	els := make([]any, 0, len(d.Elements))
	for _, e := range d.Elements {
		els = append(els, e.Map())
	}
	m["elements"] = els
	return m
}

// Bump 画布版本自增 1，每次成功写回前调用。
func (d *Document) Bump() { d.Version++ }

// Element 按 id 查找图元，未找到返回 nil。
func (d *Document) Element(id string) *Element {
	for _, e := range d.Elements {
		if e.ID == id {
			return e
		}
	}
	return nil
}

// Add 追加图元：type 必填，缺 id 时由服务端生成，重复 id 返回 ErrDuplicateElem。
func (d *Document) Add(el *Element) error {
	if el.Type == "" {
		return ErrInvalidElem
	}
	if el.ID == "" {
		el.ID = uuid.NewString()
	}
	for _, e := range d.Elements {
		if e.ID == el.ID {
			return ErrDuplicateElem
		}
	}
	d.Elements = append(d.Elements, el)
	return nil
}

// Patch 对图元做浅合并更新：patch 中出现的顶层字段整体覆盖（id 不可改），
// 未提及的字段保留原值。图元不存在返回 (nil, nil)。
func (d *Document) Patch(id string, patch map[string]any) (*Element, error) {
	el := d.Element(id)
	if el == nil {
		return nil, nil
	}
	if t, ok := patch["type"]; ok {
		ts, isStr := t.(string)
		if !isStr || ts == "" {
			return nil, ErrInvalidElem
		}
		el.Type = ts
	}
	delete(patch, "id")
	for k, v := range patch {
		el.props[k] = v
	}
	return el, nil
}

// Remove 删除图元，返回是否确有删除。
func (d *Document) Remove(id string) bool {
	for i, e := range d.Elements {
		if e.ID == id {
			d.Elements = append(d.Elements[:i], d.Elements[i+1:]...)
			return true
		}
	}
	return false
}

// NewElement 把客户端提交的 JSON 对象转换为 Element（抽出一等字段，其余进 props）。
func NewElement(m map[string]any) *Element {
	el := &Element{props: make(map[string]any, len(m))}
	for k, v := range m {
		switch k {
		case "id":
			el.ID, _ = v.(string)
		case "type":
			el.Type, _ = v.(string)
		default:
			el.props[k] = v
		}
	}
	return el
}

// Map 返回图元的完整 map 表示（props + id + type）。
func (e *Element) Map() map[string]any {
	m := make(map[string]any, len(e.props)+2)
	for k, v := range e.props {
		m[k] = v
	}
	m["id"] = e.ID
	m["type"] = e.Type
	return m
}
