import { createDefaultMeta, type ResumeProject } from '../types/resume'

/** 创建一份开箱即用的示例简历工程，展示顶栏、信息网格、Markdown 与经历模块组合。 */
export function createSampleResume(): ResumeProject {
  return {
    version: 1,
    meta: createDefaultMeta(),
    header: {
      name: '张示例',
      subtitle: 'PERSONAL RESUME',
      showAvatar: false,
      avatar: '',
      fields: [
        { id: 'f-gender', icon: 'gender', label: '性别', value: '男' },
        { id: 'f-age', icon: 'age', label: '年龄', value: '22' },
        { id: 'f-phone', icon: 'phone', label: '电话', value: '138-0000-0000' },
        { id: 'f-email', icon: 'email', label: '邮箱', value: 'example@domain.com' },
        { id: 'f-github', icon: 'github', label: 'GitHub', value: 'github.com/example' },
      ],
    },
    sections: [
      {
        id: 'sec-intent',
        type: 'grid',
        title: '求职意向',
        icon: 'target',
        visible: true,
        columns: 2,
        items: [
          { id: 'g-role', label: '意向岗位', value: '软件 / Web 全栈开发' },
          { id: 'g-city', label: '意向城市', value: '杭州 / 上海 / 宁波' },
        ],
      },
      {
        id: 'sec-summary',
        type: 'markdown',
        title: '个人优势',
        icon: 'quote',
        visible: true,
        content: [
          '1. 熟悉 **Vue 3 / React + TypeScript** 前端工程化开发，掌握响应式布局与主流组件库；具备 Node.js（Express）与 Python（Flask）后端开发与部署经验。',
          '2. 精通 **Python** 与 **JavaScript/TypeScript**，熟悉 Linux 部署、Docker 容器化与 Nginx 反向代理配置。',
          '3. 具备深度 **AI Agent 辅助研发** 实践，善于制定项目规范、维护工程知识库，保障大规模代码协作质量。',
        ].join('\n\n'),
      },
      {
        id: 'sec-exp',
        type: 'entries',
        title: '工作经历',
        icon: 'briefcase',
        visible: true,
        items: [
          {
            id: 'exp-1',
            visible: true,
            title: '示例科技有限公司',
            tags: ['Web 全栈开发', '实习'],
            dateRange: '2026.07 - 2026.09',
            content: [
              '- 负责核心 Web IDE 模块的前后端设计与实现，基于 **React + Express** 完成多视图联动编辑功能。',
              '- 建立工程 lint 规范与知识库文档，通过工具链约束提升团队代码一致性与交付效率。',
            ].join('\n'),
          },
          {
            id: 'exp-2',
            visible: true,
            title: '星云软件工作室',
            tags: ['前端开发', '实习'],
            dateRange: '2025.11 - 2026.02',
            content: [
              '- 使用 **Vue 3 / React** 实现管理后台与数据可视化页面，完成桌面端与移动端响应式适配。',
              '- 参与 Flask REST API 联调与接口性能优化，首屏加载耗时降低 35%。',
            ].join('\n'),
          },
        ],
      },
      {
        id: 'sec-projects',
        type: 'markdown',
        title: '开源与项目经验',
        icon: 'code',
        visible: true,
        content: [
          '- **模块化简历编辑器**：基于 Vue 3 + Markdown 实现所见即所得简历编排与 A4 PDF 导出，支持 JSON 工程持久化。',
          '- **个人技术博客**：使用静态站点与 CloudFlare Pages 部署，持续沉淀工程实践与安全笔记。',
        ].join('\n'),
      },
      {
        id: 'sec-awards',
        type: 'markdown',
        title: '荣誉证书',
        icon: 'award',
        visible: true,
        content: [
          '- 2025 全国大学生软件设计大赛 省级一等奖',
          '- 2024 大学生网络与信息安全竞赛 省级二等奖',
        ].join('\n'),
      },
      {
        id: 'sec-edu',
        type: 'entries',
        title: '教育经历',
        icon: 'graduation',
        visible: true,
        items: [
          {
            id: 'edu-1',
            visible: true,
            title: '示例大学',
            tags: ['计算机科学与技术', '本科'],
            dateRange: '2023.09 - 2027.06',
            content: '主修数据结构、操作系统、计算机网络、数据库系统原理；担任院级网络实验室管理员。',
          },
        ],
      },
    ],
  }
}
