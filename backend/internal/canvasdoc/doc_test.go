package canvasdoc

import (
	"errors"
	"testing"
)

func mustParse(t *testing.T, data string) *Document {
	t.Helper()
	doc, err := Parse([]byte(data))
	if err != nil {
		t.Fatalf("Parse(%s): %v", data, err)
	}
	return doc
}

func TestParseEmptyAndRoundTrip(t *testing.T) {
	for _, empty := range []string{"", "{}", "null"} {
		doc, err := Parse([]byte(empty))
		if err != nil {
			t.Fatalf("Parse(%q): %v", empty, err)
		}
		if len(doc.Elements) != 0 {
			t.Fatalf("expected empty elements, got %d", len(doc.Elements))
		}
	}

	doc := mustParse(t, `{"version":3,"background":{"color":"#fff"},"elements":[{"id":"e1","type":"text","text":"hi"}]}`)
	if doc.Version != 3 {
		t.Fatalf("version = %d", doc.Version)
	}
	if len(doc.Elements) != 1 || doc.Elements[0].ID != "e1" {
		t.Fatalf("elements = %+v", doc.Elements)
	}

	// 序列化后画布级扩展字段与图元属性不丢失
	out, err := doc.Bytes()
	if err != nil {
		t.Fatalf("Bytes: %v", err)
	}
	again := mustParse(t, string(out))
	if bg, ok := again.extra["background"].(map[string]any); !ok || bg["color"] != "#fff" {
		t.Fatalf("background lost: %v", again.extra)
	}
	if text, _ := again.Elements[0].props["text"].(string); text != "hi" {
		t.Fatalf("element props lost: %+v", again.Elements[0])
	}
}

func TestParseInvalidJSON(t *testing.T) {
	if _, err := Parse([]byte(`{"elements":`)); !errors.Is(err, ErrInvalidJSON) {
		t.Fatalf("expected ErrInvalidJSON, got %v", err)
	}
	if _, err := Parse([]byte(`{"elements":"nope"}`)); !errors.Is(err, ErrInvalidJSON) {
		t.Fatalf("expected ErrInvalidJSON for bad elements, got %v", err)
	}
}

func TestAddGeneratesIDAndRejectsDuplicateAndEmptyType(t *testing.T) {
	doc := mustParse(t, `{}`)
	if err := doc.Add(NewElement(map[string]any{"x": 1})); !errors.Is(err, ErrInvalidElem) {
		t.Fatalf("expected ErrInvalidElem, got %v", err)
	}

	el := NewElement(map[string]any{"type": "image", "src": "a.png"})
	if err := doc.Add(el); err != nil {
		t.Fatalf("Add: %v", err)
	}
	if el.ID == "" {
		t.Fatalf("expected server-generated id")
	}
	if err := doc.Add(NewElement(map[string]any{"id": el.ID, "type": "text"})); !errors.Is(err, ErrDuplicateElem) {
		t.Fatalf("expected ErrDuplicateElem, got %v", err)
	}
}

func TestPatchMergesAndProtectsID(t *testing.T) {
	doc := mustParse(t, `{"elements":[{"id":"e1","type":"text","x":10,"style":{"color":"red"}}]}`)

	patch := map[string]any{"id": "hacked", "y": 42, "style": map[string]any{"fontSize": 12}}
	el, err := doc.Patch("e1", patch)
	if err != nil || el == nil {
		t.Fatalf("Patch: %v, %v", el, err)
	}
	m := el.Map()
	if m["id"] != "e1" {
		t.Fatalf("id must be immutable, got %v", m["id"])
	}
	if m["x"] != float64(10) {
		t.Fatalf("untouched field lost: %v", m["x"])
	}
	// 顶层浅合并：style 整体覆盖为 patch 提供的值
	style, _ := m["style"].(map[string]any)
	if style["fontSize"] != 12 {
		t.Fatalf("patch not applied: %v", m["style"])
	}

	if _, err := doc.Patch("missing", patch); err != nil {
		t.Fatalf("missing element should return nil,nil, got %v", err)
	}
}

func TestRemoveAndBump(t *testing.T) {
	doc := mustParse(t, `{"elements":[{"id":"e1","type":"text"}]}`)
	if !doc.Remove("e1") || doc.Remove("e1") {
		t.Fatalf("Remove should be idempotent-once")
	}
	if doc.Element("e1") != nil {
		t.Fatalf("element still present after Remove")
	}
	doc.Bump()
	if doc.Version != 1 {
		t.Fatalf("version = %d", doc.Version)
	}
}
