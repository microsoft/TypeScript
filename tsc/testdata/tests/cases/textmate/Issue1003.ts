class C {
    private m() {
        const showFoldingControls: "mouseover" | "always" | "never" =
            this._editor.getOption();
        return showFoldingControls;
    }
}
