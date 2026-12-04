import awardSvg from 'lucide-static/icons/award.svg?raw'
import briefcaseSvg from 'lucide-static/icons/briefcase.svg?raw'
import cakeSvg from 'lucide-static/icons/cake.svg?raw'
import code2Svg from 'lucide-static/icons/code-2.svg?raw'
import dotSvg from 'lucide-static/icons/dot.svg?raw'
import fileTextSvg from 'lucide-static/icons/file-text.svg?raw'
import folderKanbanSvg from 'lucide-static/icons/folder-kanban.svg?raw'
import gitBranchSvg from 'lucide-static/icons/git-branch.svg?raw'
import graduationCapSvg from 'lucide-static/icons/graduation-cap.svg?raw'
import idCardSvg from 'lucide-static/icons/id-card.svg?raw'
import linkSvg from 'lucide-static/icons/link.svg?raw'
import mailSvg from 'lucide-static/icons/mail.svg?raw'
import mapPinSvg from 'lucide-static/icons/map-pin.svg?raw'
import phoneSvg from 'lucide-static/icons/phone.svg?raw'
import quoteSvg from 'lucide-static/icons/quote.svg?raw'
import starSvg from 'lucide-static/icons/star.svg?raw'
import targetSvg from 'lucide-static/icons/target.svg?raw'
import venusAndMarsSvg from 'lucide-static/icons/venus-and-mars.svg?raw'
import wrenchSvg from 'lucide-static/icons/wrench.svg?raw'
import type { HeaderFieldIcon, SectionIconKey } from '../types/resume'

/** 顶栏基本信息项图标的中文名称映射，用于下拉选择。 */
export const HEADER_FIELD_ICON_OPTIONS: ReadonlyArray<{ value: HeaderFieldIcon; label: string }> = [
  { value: 'gender', label: '性别' },
  { value: 'age', label: '年龄 / 生日' },
  { value: 'phone', label: '电话' },
  { value: 'email', label: '邮箱' },
  { value: 'location', label: '城市 / 地址' },
  { value: 'github', label: 'GitHub / 代码' },
  { value: 'link', label: '个人主页' },
  { value: 'education', label: '学历 / 学校' },
  { value: 'custom', label: '通用圆点' },
]

/** 模块标题图标的中文名称映射，用于下拉选择。 */
export const SECTION_ICON_OPTIONS: ReadonlyArray<{ value: SectionIconKey; label: string }> = [
  { value: 'target', label: '求职意向 / 目标' },
  { value: 'quote', label: '自我评价 / 引号' },
  { value: 'code', label: '开发经验 / 代码' },
  { value: 'award', label: '荣誉证书 / 奖章' },
  { value: 'briefcase', label: '工作经历 / 公文包' },
  { value: 'graduation', label: '教育经历 / 学士帽' },
  { value: 'folder', label: '项目经历 / 看板' },
  { value: 'wrench', label: '专业技能 / 工具' },
  { value: 'user', label: '个人信息 / 名片' },
  { value: 'star', label: '亮点 / 星标' },
  { value: 'file', label: '通用文档' },
]

function cleanSvg(raw: string): string {
  return raw.replace(/<!--[\s\S]*?-->\s*/g, '').trim()
}

const HEADER_ICON_SVGS: Record<HeaderFieldIcon, string> = {
  gender: cleanSvg(venusAndMarsSvg),
  age: cleanSvg(cakeSvg),
  phone: cleanSvg(phoneSvg),
  email: cleanSvg(mailSvg),
  location: cleanSvg(mapPinSvg),
  github: cleanSvg(gitBranchSvg),
  link: cleanSvg(linkSvg),
  education: cleanSvg(graduationCapSvg),
  custom: cleanSvg(dotSvg),
}

const SECTION_ICON_SVGS: Record<SectionIconKey, string> = {
  target: cleanSvg(targetSvg),
  quote: cleanSvg(quoteSvg),
  code: cleanSvg(code2Svg),
  award: cleanSvg(awardSvg),
  briefcase: cleanSvg(briefcaseSvg),
  graduation: cleanSvg(graduationCapSvg),
  folder: cleanSvg(folderKanbanSvg),
  wrench: cleanSvg(wrenchSvg),
  user: cleanSvg(idCardSvg),
  star: cleanSvg(starSvg),
  file: cleanSvg(fileTextSvg),
}

/** 获取顶栏基本信息图标的 Lucide SVG 字符串。 */
export function getHeaderFieldIconSvg(icon: HeaderFieldIcon): string {
  return HEADER_ICON_SVGS[icon]
}

/** 获取模块标题图标的 Lucide SVG 字符串。 */
export function getSectionIconSvg(icon: SectionIconKey): string {
  return SECTION_ICON_SVGS[icon]
}
