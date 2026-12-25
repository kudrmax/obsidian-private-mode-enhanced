import assert from "node:assert/strict";
import test from "node:test";
import {EditorState, Transaction, TransactionSpec} from "@codemirror/state";

// Повторяет Editor из Obsidian: его transaction() всегда просит CodeMirror прокрутить к каретке.
function obsidianEditor() {
    const state = EditorState.create({doc: "secret line"});
    const dispatched: Transaction[] = [];
    const cm = {
        dispatch: (...specs: TransactionSpec[]) => {
            dispatched.push(state.update(...specs));
        },
    };
    return {
        dispatched,
        editor: {cm, transaction: () => cm.dispatch({scrollIntoView: true})},
    };
}

test("refreshing cursor-reveal decorations reaches the editor as one transaction", async () => {
    const {refreshCursorReveal} = await import("./cursor-reveal.ts");
    const {editor, dispatched} = obsidianEditor();

    refreshCursorReveal(editor);

    assert.equal(dispatched.length, 1);
});

test("refreshing cursor-reveal decorations leaves the scroll position alone", async () => {
    const {refreshCursorReveal} = await import("./cursor-reveal.ts");
    const {editor, dispatched} = obsidianEditor();

    refreshCursorReveal(editor);

    assert.deepEqual(dispatched.map((transaction) => transaction.scrollIntoView), [false]);
});

test("refreshing cursor-reveal decorations changes neither the text nor the selection", async () => {
    const {refreshCursorReveal} = await import("./cursor-reveal.ts");
    const {editor, dispatched} = obsidianEditor();

    refreshCursorReveal(editor);

    assert.deepEqual(
        dispatched.map((transaction) => [transaction.docChanged, transaction.selection]),
        [[false, undefined]],
    );
});

test("an editor without a CodeMirror view is skipped", async () => {
    const {refreshCursorReveal} = await import("./cursor-reveal.ts");

    assert.doesNotThrow(() => refreshCursorReveal({}));
});
