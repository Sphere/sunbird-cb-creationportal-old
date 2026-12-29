import { readFileSync } from 'fs'
import { join } from 'path'

describe('CatalogSelectComponent template', () => {
  const html = readFileSync(join(__dirname, 'catalog-select.component.html'), 'utf8').replace(/\s+/g, ' ')

  it('sits on the shared dialog shell with a native Done button', () => {
    expect(html).toContain('class="ws-dialog cs-dialog"')
    expect(html).toContain('class="ws-dialog__header"')
    expect(html).toContain('class="ws-dialog__footer"')
    expect(html).toContain('class="ws-btn ws-btn--primary" (click)="onClose()">Done')
    expect(html).not.toMatch(/mat-(raised|stroked|flat)-button/)
    expect(html).not.toMatch(/<button mat-button/)
  })

  it('closes with the selection from the labelled close button too', () => {
    expect(html).toContain('class="ws-dialog__close" (click)="onClose()" aria-label="Close"')
  })

  it('keeps the tree, leaf and parent toggles and the partial state', () => {
    expect(html).toContain('[dataSource]="dataSource" [treeControl]="treeControl"')
    expect(html).toContain('(change)="todoLeafItemSelectionToggle(node)"')
    expect(html).toContain('(change)="todoItemSelectionToggle(node)"')
    expect(html).toContain('[indeterminate]="descendantsPartiallySelected(node)"')
    expect(html).toContain('[checked]="descendantsAllSelected(node)"')
    expect(html).toContain('matTreeNodeToggle')
  })

  it('names each expand toggle after its node and shows a shimmer while loading', () => {
    expect(html).not.toContain('node.filename')
    expect(html).toContain("(treeControl.isExpanded(node) ? 'Collapse ' : 'Expand ') + node.name")
    expect(html).toContain('<ws-skeleton-group')
  })
})
