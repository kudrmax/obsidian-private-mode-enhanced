// Сквозная проверка в живом Obsidian: пересбор декораций не двигает прокрутку и по-прежнему
// срабатывает на смену уровня и тегов. Запуск и чтение результата описаны в CLAUDE.md.
(async function () {
    const res = (window.__pmE2E = {done: false, steps: [], errors: []});
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const get = (path) => app.vault.getAbstractFileByPath(path);
    const put = (path, text) => (get(path) ? app.vault.modify(get(path), text) : app.vault.create(path, text));
    const notes = {
        long: "pm-e2e-long.md",
        other: "pm-e2e-other.md",
        private: "pm-e2e-private.md",
        always: "pm-e2e-always.md",
    };
    let leaf = null;
    try {
        const plugin = app.plugins.plugins["private-mode-enhanced"];
        if (!plugin) throw new Error("private-mode-enhanced is not enabled in this vault");
        if (app.vault.getMarkdownFiles().length > 50) throw new Error("run this in a small test vault, not in a real one");
        if (document.visibilityState !== "visible") throw new Error("the Obsidian window must be visible: CodeMirror measures nothing in a hidden one");
        res.version = plugin.manifest.version;

        const paragraphs = Array.from({length: 150}, (_, i) => `Абзац ${i + 1}. Просто текст, чтобы заметка была длиннее экрана.`);
        await put(notes.long, paragraphs.join("\n\n") + "\n");
        await put(notes.other, "x");
        await put(notes.private, "---\ntags:\n  - private\n---\nпервая строка секрет\n\nвторая строка тайна слово\n");
        await put(notes.always, "обычная строка текста здесь\n\nещё строка\n");
        await wait(1500);
        const savedLevel = plugin.settings.currentLevel;
        const command = (id) => app.commands.executeCommandById("private-mode-enhanced:" + id);

        leaf = app.workspace.getLeaf("tab");
        await leaf.openFile(get(notes.long), {active: true});
        await wait(900);
        const scroller = leaf.view.containerEl.querySelector(".cm-scroller");
        leaf.view.editor.setCursor({line: 0, ch: 0});
        await wait(300);
        const keepsScroll = async (name, trigger) => {
            scroller.scrollTop = 3000;
            await wait(500);
            const before = Math.round(scroller.scrollTop);
            await trigger();
            await wait(1000);
            const after = Math.round(scroller.scrollTop);
            res.steps.push({name: "scroll stays: " + name, ok: Math.abs(after - before) <= 30, detail: before + " -> " + after});
        };
        await keepsScroll("another note is modified", () => app.vault.modify(get(notes.other), "x " + Date.now()));
        await keepsScroll("layout-change", async () => app.workspace.trigger("layout-change"));
        await keepsScroll("blur level switched to hard-char", async () => command("hard-char"));
        await keepsScroll("blur level switched to reveal-all", async () => command("reveal-all"));

        const blurSpans = () => leaf.view.containerEl.querySelectorAll(".cm-content .private-mode-cursor-blur").length;
        const leafEl = () => leaf.view.containerEl.closest(".workspace-leaf");
        const check = (name, ok, detail) => res.steps.push({name: "decorations: " + name, ok: Boolean(ok), detail});

        await leaf.openFile(get(notes.private), {active: true});
        await wait(900);
        leaf.view.editor.setCursor({line: 4, ch: 6});
        await wait(300);
        check("private note is classified", leafEl().classList.contains("private-mode-private-note"), leafEl().className);
        command("reveal-all");
        await wait(400);
        check("reveal-all leaves the active line clear", blurSpans() === 0, blurSpans());
        command("hard-char");
        await wait(400);
        check("hard-char blurs the active line without a cursor move", blurSpans() > 0, blurSpans());
        command("hard-words");
        await wait(400);
        check("hard-words blurs the active line", blurSpans() > 0, blurSpans());
        command("reveal-all");
        await wait(400);
        check("back to reveal-all clears the active line", blurSpans() === 0, blurSpans());

        await leaf.openFile(get(notes.always), {active: true});
        await wait(900);
        leaf.view.editor.setCursor({line: 0, ch: 5});
        await wait(300);
        check("untagged note stays clear", blurSpans() === 0, blurSpans());
        await app.vault.modify(get(notes.always), "---\ntags:\n  - private-always\n---\nобычная строка текста здесь\n\nещё строка\n");
        await wait(1800);
        leaf.view.editor.setCursor({line: 4, ch: 5});
        await wait(100);
        check("private-always tag classifies the leaf", leafEl().classList.contains("private-mode-private-always-note"), leafEl().className);
        check("private-always tag blurs the active line", blurSpans() > 0, blurSpans());
        await app.vault.modify(get(notes.always), "обычная строка текста здесь\n\nещё строка\n");
        await wait(1800);
        check("removing the tag clears the active line without touching the editor", blurSpans() === 0, blurSpans());

        plugin.settings.currentLevel = savedLevel;
        plugin.updateGlobalRevealStyle();
        await wait(300);
    } catch (error) {
        res.errors.push(String((error && error.stack) || error));
    }
    if (leaf) leaf.detach();
    for (const path of Object.values(notes)) {
        if (get(path)) await app.vault.trash(get(path), true);
    }
    res.failed = res.steps.filter((step) => !step.ok).length + res.errors.length;
    res.done = true;
})();
"e2e started";
