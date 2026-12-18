export interface TreeDataProvider<T> {
    /**
     * @return {@link TreeItem} representation of the element
     */
    getTreeItem(element: T): T;
}
