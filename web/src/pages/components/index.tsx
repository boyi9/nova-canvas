import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, Download, Plus, SlidersHorizontal, Trash2 } from "lucide-react";

import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
    FormField,
    PropertyGrid,
    PropertyPanel,
    PropertyPanelBody,
    PropertyPanelFooter,
    PropertyPanelHeader,
    PropertyRow,
    PropertySection,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    UIButton,
    UICheckbox,
    UIColorPicker,
    UIInput,
    UISwitch,
    UITextarea,
} from "@/components/ui";

export default function ComponentsPage() {
    const { t } = useTranslation();
    const [name, setName] = useState("Nova Button");
    const [email, setEmail] = useState("designer@example.com");
    const [notes, setNotes] = useState("Shared production controls.");
    const [enabled, setEnabled] = useState(true);
    const [subscribed, setSubscribed] = useState(false);
    const [confirmations, setConfirmations] = useState(0);
    const [lastAction, setLastAction] = useState<string | null>(null);
    const [fill, setFill] = useState("#2563eb");
    const [size, setSize] = useState("medium");
    const [radius, setRadius] = useState("12");
    const [visible, setVisible] = useState(true);
    const emailError = email.trim() ? (email.includes("@") ? undefined : t("componentLibrary.forms.error")) : t("componentLibrary.forms.error");

    return (
        <main className="thin-scrollbar h-full overflow-y-auto bg-background">
            <div className="mx-auto w-full max-w-6xl px-6 py-8">
                <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("componentLibrary.title")}</h1>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{t("componentLibrary.description")}</p>
                    </div>
                    <UIButton leadingIcon={<SlidersHorizontal />}>{t("componentLibrary.properties.headerTitle")}</UIButton>
                </header>

                <div className="grid gap-6 lg:grid-cols-2">
                    <section data-testid="components-buttons" className="rounded-xl border border-border bg-card p-5">
                        <h2 className="mb-4 text-sm font-semibold text-foreground">{t("componentLibrary.buttons.title")}</h2>
                        <div className="flex flex-wrap items-center gap-3">
                            <UIButton>{t("componentLibrary.buttons.primary")}</UIButton>
                            <UIButton variant="secondary">{t("componentLibrary.buttons.secondary")}</UIButton>
                            <UIButton variant="outline">{t("componentLibrary.buttons.outline")}</UIButton>
                            <UIButton variant="ghost">{t("componentLibrary.buttons.ghost")}</UIButton>
                            <UIButton variant="destructive">{t("componentLibrary.buttons.destructive")}</UIButton>
                            <UIButton loading>{t("componentLibrary.buttons.loading")}</UIButton>
                            <UIButton variant="outline" size="icon" aria-label={t("componentLibrary.buttons.icon")}>
                                <Plus />
                            </UIButton>
                        </div>
                    </section>

                    <section data-testid="components-forms" className="rounded-xl border border-border bg-card p-5">
                        <h2 className="mb-4 text-sm font-semibold text-foreground">{t("componentLibrary.forms.title")}</h2>
                        <PropertyGrid className="grid-cols-1">
                            <FormField label={t("componentLibrary.forms.name")} required>
                                <UIInput value={name} onChange={(event) => setName(event.target.value)} placeholder={t("componentLibrary.forms.namePlaceholder")} />
                            </FormField>
                            <FormField label={t("componentLibrary.forms.email")} required error={emailError}>
                                <UIInput type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("componentLibrary.forms.emailPlaceholder")} invalid={Boolean(emailError)} />
                            </FormField>
                            <FormField label={t("componentLibrary.forms.notes")} hint={t("componentLibrary.forms.hint")}>
                                <UITextarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t("componentLibrary.forms.notesPlaceholder")} />
                            </FormField>
                            <FormField label={t("componentLibrary.forms.enabled")}>
                                <UISwitch checked={enabled} onCheckedChange={setEnabled} />
                            </FormField>
                            <FormField label={t("componentLibrary.forms.subscribed")}>
                                <UICheckbox checked={subscribed} onChange={(event) => setSubscribed(event.target.checked)} />
                            </FormField>
                        </PropertyGrid>
                    </section>

                    <section data-testid="components-dialog" className="rounded-xl border border-border bg-card p-5">
                        <h2 className="mb-4 text-sm font-semibold text-foreground">{t("componentLibrary.dialog.title")}</h2>
                        <div className="flex flex-wrap items-center gap-3">
                            <Dialog>
                                <DialogTrigger asChild>
                                    <UIButton variant="outline">{t("componentLibrary.dialog.open")}</UIButton>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>{t("componentLibrary.dialog.dialogTitle")}</DialogTitle>
                                        <DialogDescription>{t("componentLibrary.dialog.dialogDescription")}</DialogDescription>
                                    </DialogHeader>
                                    <PropertyGrid className="grid-cols-1">
                                        <FormField label={t("componentLibrary.forms.name")}>
                                            <UIInput value={name} onChange={(event) => setName(event.target.value)} />
                                        </FormField>
                                        <FormField label={t("componentLibrary.color.fill")}>
                                            <UIColorPicker value={fill} onChange={setFill} allowNone noneLabel={t("componentLibrary.color.none")} />
                                        </FormField>
                                    </PropertyGrid>
                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <UIButton variant="ghost">{t("componentLibrary.dialog.cancel")}</UIButton>
                                        </DialogClose>
                                        <DialogClose asChild>
                                            <UIButton onClick={() => setConfirmations((count) => count + 1)}>{t("componentLibrary.dialog.confirm")}</UIButton>
                                        </DialogClose>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                            <span className="text-xs text-muted-foreground">
                                {t("componentLibrary.dialog.result")}: {confirmations}
                            </span>
                        </div>
                    </section>

                    <section data-testid="components-dropdown" className="rounded-xl border border-border bg-card p-5">
                        <h2 className="mb-4 text-sm font-semibold text-foreground">{t("componentLibrary.dropdown.title")}</h2>
                        <div className="flex flex-wrap items-center gap-3">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <UIButton variant="outline">{t("componentLibrary.dropdown.open")}</UIButton>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start">
                                    <DropdownMenuItem onSelect={() => setLastAction("duplicate")}>
                                        <Copy />
                                        {t("componentLibrary.dropdown.duplicate")}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => setLastAction("export")}>
                                        <Download />
                                        {t("componentLibrary.dropdown.export")}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem variant="destructive" onSelect={() => setLastAction("delete")}>
                                        <Trash2 />
                                        {t("componentLibrary.dropdown.delete")}
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                            <span className="text-xs text-muted-foreground">
                                {t("componentLibrary.dropdown.selected")}: {lastAction || "-"}
                            </span>
                        </div>
                    </section>

                    <section data-testid="components-color-picker" className="rounded-xl border border-border bg-card p-5">
                        <h2 className="mb-4 text-sm font-semibold text-foreground">{t("componentLibrary.color.title")}</h2>
                        <div className="flex flex-wrap items-center gap-3">
                            <UIColorPicker value={fill} onChange={setFill} allowNone noneLabel={t("componentLibrary.color.none")} triggerTestId="showcase-color-picker" />
                            <span className="font-mono text-xs text-muted-foreground">{fill}</span>
                        </div>
                    </section>

                    <section data-testid="components-property-panel" className="rounded-xl border border-border bg-card p-5">
                        <h2 className="mb-4 text-sm font-semibold text-foreground">{t("componentLibrary.properties.title")}</h2>
                        <PropertyPanel className="w-full">
                            <PropertyPanelHeader title={t("componentLibrary.properties.headerTitle")} description={t("componentLibrary.properties.headerDescription")} />
                            <PropertyPanelBody>
                                <PropertySection title={t("componentLibrary.properties.section")}>
                                    <PropertyRow label={t("componentLibrary.properties.label")} hint={t("componentLibrary.properties.labelHint")}>
                                        <UIInput className="h-8 w-36" value={name} onChange={(event) => setName(event.target.value)} aria-label={t("componentLibrary.properties.label")} />
                                    </PropertyRow>
                                    <PropertyRow label={t("componentLibrary.color.fill")}>
                                        <UIColorPicker value={fill} onChange={setFill} allowNone noneLabel={t("componentLibrary.color.none")} showValue={false} triggerTestId="property-color-picker" />
                                    </PropertyRow>
                                    <PropertyRow label={t("componentLibrary.properties.size")}>
                                        <Select value={size} onValueChange={setSize}>
                                            <SelectTrigger className="h-8 w-28" aria-label={t("componentLibrary.properties.size")}>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="small">{t("componentLibrary.properties.small")}</SelectItem>
                                                <SelectItem value="medium">{t("componentLibrary.properties.medium")}</SelectItem>
                                                <SelectItem value="large">{t("componentLibrary.properties.large")}</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </PropertyRow>
                                    <PropertyRow label={t("componentLibrary.properties.radius")}>
                                        <UIInput className="h-8 w-20 text-right" inputMode="numeric" value={radius} onChange={(event) => setRadius(event.target.value.replace(/[^0-9]/g, ""))} />
                                    </PropertyRow>
                                    <PropertyRow label={t("componentLibrary.properties.visible")}>
                                        <UISwitch checked={visible} onCheckedChange={setVisible} />
                                    </PropertyRow>
                                </PropertySection>
                            </PropertyPanelBody>
                            <PropertyPanelFooter>
                                <span className="mr-auto text-xs text-muted-foreground">{t("componentLibrary.properties.footer")}</span>
                                <UIButton size="sm" variant="outline">
                                    {t("common.cancel")}
                                </UIButton>
                                <UIButton size="sm">{t("common.save")}</UIButton>
                            </PropertyPanelFooter>
                        </PropertyPanel>
                    </section>
                </div>
            </div>
        </main>
    );
}
