import { getNeumorphismPageMarginMm } from '../styles/resume-sheet'
import type { ResumeMeta } from '../types/resume'

const A4_HEIGHT_MM = 297
// slot 自带 12px 底部缓冲，这里只留 4px 防舍入抖动，避免底部出现过大留白
const PAGE_SAFETY_PX = 4
// 自动把拆卡后页底剩余空隙均摊到该页顶部与卡间空隙，使上下边距对称；限制单处最大增量以免拉开过大间距
const MAX_BALANCE_GAP_PX = 16

interface SplitPlan {
  /** 第一个不再完整容纳于当前页的子节点；为 null 时表示需要钻入列表或段落内部拆分。 */
  splitNode: Element | null
  /** 若跨越分页的节点本身是列表，这里保存需要拆分的列表及首个溢出 `<li>` 下标。 */
  listSplit?: { listEl: HTMLOListElement | HTMLUListElement; firstOverflowIndex: number }
  /** 若跨越分页的节点是带 `<br>` 换行的 `<p>`，这里保存拆分节点下标。 */
  paragraphSplit?: { pEl: HTMLParagraphElement; firstOverflowChildIndex: number }
}

function measurePxPerMm(doc: Document): number {
  const probe = doc.createElement('div')
  probe.style.cssText = 'position:absolute;visibility:hidden;height:100mm;width:1px;pointer-events:none;'
  doc.body.append(probe)
  const pxPerMm = probe.getBoundingClientRect().height / 100
  probe.remove()
  return pxPerMm > 0 ? pxPerMm : 96 / 25.4
}

function getEffectiveBottom(el: Element, sheetTop: number, shiftY: number): number {
  return el.getBoundingClientRect().bottom - sheetTop + shiftY
}

function getEffectiveTop(el: Element, sheetTop: number, shiftY: number): number {
  return el.getBoundingClientRect().top - sheetTop + shiftY
}

/** 按 `<br>` 将段落的 `childNodes` 切分为逻辑行并测量首个溢出行的起始节点下标。 */
function findParagraphBrSplitIndex(
  doc: Document,
  pEl: HTMLParagraphElement,
  sheetTop: number,
  shiftY: number,
  availableBottom: number,
): number | null {
  const nodes = Array.from(pEl.childNodes)
  const lines: Array<{ startIdx: number; endIdx: number }> = []
  let start = 0
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    // 跨 iframe 文档操作时，节点不属于父窗口的 Element 原型，需用 nodeType 判断
    if (node && node.nodeType === 1 && (node as Element).tagName === 'BR') {
      if (i > start) lines.push({ startIdx: start, endIdx: i - 1 })
      start = i + 1
    }
  }
  if (start < nodes.length) {
    lines.push({ startIdx: start, endIdx: nodes.length - 1 })
  }
  if (lines.length <= 1) return null

  const range = doc.createRange()
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const seg = lines[lineIdx]
    if (!seg) continue
    const firstNode = nodes[seg.startIdx]
    const lastNode = nodes[seg.endIdx]
    if (!firstNode || !lastNode) continue
    range.setStartBefore(firstNode)
    range.setEndAfter(lastNode)
    const lineBottom = range.getBoundingClientRect().bottom - sheetTop + shiftY
    if (lineBottom > availableBottom) {
      return lineIdx > 0 ? seg.startIdx : null
    }
  }
  return null
}

/** 计算给定容器中在 `availableBottom` 之前首个发生溢出的拆分点。 */
function findSplitPoint(
  doc: Document,
  container: Element,
  sheetTop: number,
  shiftY: number,
  availableBottom: number,
): SplitPlan | null {
  const children = Array.from(container.children)
  for (let i = 0; i < children.length; i++) {
    const child = children[i]
    if (!child) continue
    if (getEffectiveBottom(child, sheetTop, shiftY) <= availableBottom) continue

    if (child.tagName === 'OL' || child.tagName === 'UL') {
      const items = Array.from(child.children).filter((c) => c.tagName === 'LI')
      for (let liIdx = 0; liIdx < items.length; liIdx++) {
        const li = items[liIdx]
        if (!li) continue
        if (getEffectiveBottom(li, sheetTop, shiftY) > availableBottom) {
          if (liIdx > 0) {
            return {
              splitNode: null,
              listSplit: {
                listEl: child as HTMLOListElement | HTMLUListElement,
                firstOverflowIndex: liIdx,
              },
            }
          }
          return i > 0 ? { splitNode: child } : null
        }
      }
    }

    if (child.tagName === 'P') {
      const firstOverflowChildIndex = findParagraphBrSplitIndex(
        doc,
        child as HTMLParagraphElement,
        sheetTop,
        shiftY,
        availableBottom,
      )
      if (firstOverflowChildIndex !== null) {
        return {
          splitNode: null,
          paragraphSplit: {
            pEl: child as HTMLParagraphElement,
            firstOverflowChildIndex,
          },
        }
      }
    }

    return i > 0 ? { splitNode: child } : null
  }
  return null
}

function createContinuationSlot(doc: Document, sourceSlot: Element, sourceSection: Element): {
  slot2: HTMLElement
  section2: HTMLElement
} {
  const slot2 = doc.createElement('div')
  slot2.className = sourceSlot.className
  slot2.style.breakBefore = 'page'
  slot2.style.pageBreakBefore = 'always'

  const section2 = doc.createElement('section')
  section2.className = sourceSection.className
  slot2.append(section2)
  return { slot2, section2 }
}

function moveTrailingSiblings(afterEl: Element, targetParent: Element): void {
  let sibling = afterEl.nextElementSibling
  while (sibling) {
    const next = sibling.nextElementSibling
    targetParent.append(sibling)
    sibling = next
  }
}

/**
 * 尝试将跨页的 `.resume-section-slot` 在内容块边界拆分成两个完整的 Neumorphism 卡片。
 * 返回新生成的延续卡片容器；若整张卡片首项即溢出无法拆分，则返回 null。
 */
function splitCardSlot(
  doc: Document,
  slot: HTMLElement,
  sheetTop: number,
  shiftY: number,
  availableBottom: number,
): HTMLElement | null {
  const section = slot.querySelector('.resume-section')
  if (!section) return null

  const headerEl = section.querySelector('.resume-section-header')
  if (headerEl && getEffectiveBottom(headerEl, sheetTop, shiftY) > availableBottom) {
    return null
  }

  // 1. 自由 Markdown 模块：拆分 `.resume-md` 的子块、列表 `<li>` 或 `<p>` 内 `<br>` 行
  const mdBox = section.querySelector(':scope > .resume-md')
  if (mdBox) {
    const plan = findSplitPoint(doc, mdBox, sheetTop, shiftY, availableBottom)
    if (!plan) return null

    const { slot2, section2 } = createContinuationSlot(doc, slot, section)
    const md2 = doc.createElement('div')
    md2.className = mdBox.className
    section2.append(md2)

    if (plan.listSplit) {
      const { listEl, firstOverflowIndex } = plan.listSplit
      const list2 = doc.createElement(listEl.tagName.toLowerCase()) as HTMLOListElement | HTMLUListElement
      list2.className = listEl.className
      if (listEl.tagName === 'OL') {
        const startAttr = Number(listEl.getAttribute('start') || '1')
        list2.setAttribute('start', String(startAttr + firstOverflowIndex))
      }
      const listItems = Array.from(listEl.children)
      for (let i = firstOverflowIndex; i < listItems.length; i++) {
        const li = listItems[i]
        if (li) list2.append(li)
      }
      md2.append(list2)
      moveTrailingSiblings(listEl, md2)
    } else if (plan.paragraphSplit) {
      const { pEl, firstOverflowChildIndex } = plan.paragraphSplit
      const p2 = doc.createElement('p')
      const nodes = Array.from(pEl.childNodes)
      // 移除拆分点紧邻的前置 <br>，避免第二张卡片首行出现多余空行
      const prevNode = nodes[firstOverflowChildIndex - 1]
      if (prevNode && prevNode.nodeType === 1 && (prevNode as Element).tagName === 'BR') {
        ;(prevNode as Element).remove()
      }
      for (let i = firstOverflowChildIndex; i < nodes.length; i++) {
        const node = nodes[i]
        if (node) p2.append(node)
      }
      md2.append(p2)
      moveTrailingSiblings(pEl, md2)
    } else if (plan.splitNode) {
      let current: Element | null = plan.splitNode
      while (current) {
        const next: Element | null = current.nextElementSibling
        md2.append(current)
        current = next
      }
    }

    slot.after(slot2)
    return slot2
  }

  // 2. 信息网格模块：在 `.resume-grid` 单元格之间拆分
  const gridBox = section.querySelector(':scope > .resume-grid')
  if (gridBox) {
    const plan = findSplitPoint(doc, gridBox, sheetTop, shiftY, availableBottom)
    if (!plan?.splitNode) return null

    const { slot2, section2 } = createContinuationSlot(doc, slot, section)
    const grid2 = doc.createElement('div')
    grid2.className = gridBox.className
    grid2.setAttribute('style', gridBox.getAttribute('style') ?? '')
    let current: Element | null = plan.splitNode
    while (current) {
      const next: Element | null = current.nextElementSibling
      grid2.append(current)
      current = next
    }
    section2.append(grid2)
    slot.after(slot2)
    return slot2
  }

  // 3. 经历列表模块：在 `.resume-entry` 条目之间拆分
  const entries = Array.from(section.querySelectorAll(':scope > .resume-entry'))
  if (entries.length > 1) {
    const splitIdx = entries.findIndex((entry) => getEffectiveBottom(entry, sheetTop, shiftY) > availableBottom)
    if (splitIdx <= 0) return null

    const { slot2, section2 } = createContinuationSlot(doc, slot, section)
    for (let i = splitIdx; i < entries.length; i++) {
      const entry = entries[i]
      if (entry) section2.append(entry)
    }
    slot.after(slot2)
    return slot2
  }

  return null
}

/**
 * 在打印文档已经完成字体与图片加载后，对跨 A4 分页的 Neumorphism 卡片进行 DOM 级拆分，
 * 使跨页模块在上下两页各自呈现圆角完整、投影闭合的独立卡片。
 */
export function splitNeumorphismCardsForPrint(doc: Document, meta: ResumeMeta): void {
  if (meta.stylePreset !== 'neumorphism') return

  const sheet = doc.querySelector('.resume-sheet.style-neumorphism')
  if (!sheet) return

  const pxPerMm = measurePxPerMm(doc)
  const nmMarginMm = getNeumorphismPageMarginMm(meta.pagePaddingY)
  const pageContentHeightPx = (A4_HEIGHT_MM - 2 * nmMarginMm) * pxPerMm
  if (pageContentHeightPx <= 100) return

  const win = doc.defaultView
  const sheetTop = sheet.getBoundingClientRect().top

  let pageIndex = 0
  let shiftY = 0
  const pageBottom = (idx: number): number => (idx + 1) * pageContentHeightPx
  const slotsOnCurrentPage: HTMLElement[] = []

  const balancePageMargins = (pageIdx: number): void => {
    const count = slotsOnCurrentPage.length
    const lastSlot = slotsOnCurrentPage[count - 1]
    if (count < 2 || !lastSlot) return

    const lastBottom = getEffectiveBottom(lastSlot, sheetTop, shiftY)
    const slack = Math.max(0, pageBottom(pageIdx) - lastBottom - 2)
    if (slack <= 2) return

    // 将多余底部空隙均分到本页首个卡片上边距与 (count - 1) 个卡间空隙，使上下页边距一致
    // 修改 paddingTop 后浏览器会直接更新后续元素的 getBoundingClientRect，不能再叠加到 shiftY
    const delta = Math.min(MAX_BALANCE_GAP_PX, slack / (count + 1))
    for (const s of slotsOnCurrentPage) {
      const currentTopPad = win ? parseFloat(win.getComputedStyle(s).paddingTop) || 12 : 12
      s.style.paddingTop = `${(currentTopPad + delta).toFixed(2)}px`
    }
  }

  const body = sheet.querySelector('.resume-body')
  const queue: HTMLElement[] = [
    ...Array.from(sheet.querySelectorAll(':scope > .resume-header-slot')),
    ...Array.from(body?.querySelectorAll(':scope > .resume-section-slot') ?? []),
  ].filter((el): el is HTMLElement => el.nodeType === 1)

  let guard = 0
  while (queue.length > 0 && guard < 100) {
    guard++
    const slot = queue.shift()
    if (!slot) continue

    const effTop = getEffectiveTop(slot, sheetTop, shiftY)
    while (effTop >= pageBottom(pageIndex) - 1) {
      balancePageMargins(pageIndex)
      slotsOnCurrentPage.length = 0
      pageIndex++
    }

    const effBottom = getEffectiveBottom(slot, sheetTop, shiftY)
    if (effBottom <= pageBottom(pageIndex) - PAGE_SAFETY_PX) {
      slotsOnCurrentPage.push(slot)
      continue
    }

    const section = slot.querySelector('.resume-section')
    const cardPadBottom = section && win ? parseFloat(win.getComputedStyle(section).paddingBottom) || 16 : 16
    const slotPadBottom = win ? parseFloat(win.getComputedStyle(slot).paddingBottom) || 12 : 12
    const availableBottom = pageBottom(pageIndex) - cardPadBottom - slotPadBottom - PAGE_SAFETY_PX

    const slot2 = splitCardSlot(doc, slot, sheetTop, shiftY, availableBottom)
    if (slot2) {
      slotsOnCurrentPage.push(slot)
      balancePageMargins(pageIndex)
      slotsOnCurrentPage.length = 0
      pageIndex++
      shiftY = pageIndex * pageContentHeightPx - (slot2.getBoundingClientRect().top - sheetTop)
      queue.unshift(slot2)
      continue
    }

    // 无法拆出任何首屏子项时，将整张卡片顺延到下一页顶部再继续检查
    if (effTop > pageIndex * pageContentHeightPx + 1) {
      balancePageMargins(pageIndex)
      slotsOnCurrentPage.length = 0
      slot.style.breakBefore = 'page'
      slot.style.pageBreakBefore = 'always'
      pageIndex++
      shiftY = pageIndex * pageContentHeightPx - (slot.getBoundingClientRect().top - sheetTop)
      queue.unshift(slot)
    } else {
      slotsOnCurrentPage.push(slot)
    }
  }
}
