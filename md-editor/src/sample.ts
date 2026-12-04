/** 演示常用语法的 Markdown 示例文档。 */
export const SAMPLE_MARKDOWN = `# Markdown 实时编辑器

左边写，右边看。内容会自动保存在浏览器本地。

## 基本语法

**粗体**、*斜体*、~~删除线~~、\`行内代码\`，以及 [链接](https://vuejs.org)。

> 引用块：好的工具让人忘记工具本身。

- 无序列表
- 第二项
  - 嵌套项

1. 有序列表
2. 第二项

- [x] 已完成的任务
- [ ] 待办任务

## 代码块

\`\`\`js
function greet(name) {
  return \`Hello, \${name}!\`
}
console.log(greet('Markdown'))
\`\`\`

## 表格

| 功能 | 快捷键 |
| :--- | :---: |
| 粗体 | Ctrl + B |
| 斜体 | Ctrl + I |
| 链接 | Ctrl + K |
| 导出 | Ctrl + S |

---

试试顶部工具栏，或者把一个 \`.md\` 文件拖进编辑区。
`
