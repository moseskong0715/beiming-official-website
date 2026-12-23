/**
 * 路径 → 浏览器标签标题。
 *
 * 2026-12-03：此前全站 document.title 恒为「北冥」，多开几个标签完全分不清哪个是哪个。
 * 按「最长前缀优先」匹配，详情页自然继承列表页的名字（公告详情 → 公告），
 * 未命中的路径回落到站点名，不会出现空白标题。
 */

const SITE = '北冥'

/** 长前缀在前：'/admin/content' 必须先于 '/admin' 命中。 */
const TITLES: Array<[string, string]> = [
  ['/admin/content', '内容管理'],
  ['/admin/approvals', '入服审核'],
  ['/admin/invitations', '邀请码管理'],
  ['/admin/reports', '举报处理'],
  ['/admin/comments', '评论审核'],
  ['/admin/whitelist-direct', '白名单录入'],
  ['/admin/settings', '后台设置'],
  ['/admin/audit-logs', '操作日志'],
  ['/admin/modules', '模块状态'],
  ['/admin/todos', '待办中心'],
  ['/admin/users', '用户管理'],
  ['/admin', '后台'],
  ['/me/invitations', '我的邀请码'],
  ['/me/follows', '关注与粉丝'],
  ['/me/whitelist', '我的白名单'],
  ['/me/exams', '我的考试'],
  ['/me/attendance', '出勤'],
  ['/me/notifications', '通知'],
  ['/me/security', '账号安全'],
  ['/me/profile', '个人档案'],
  ['/community/topics', '话题'],
  ['/community', '社区'],
  ['/search', '搜索'],
  ['/announcements', '公告'],
  ['/guides', '指南'],
  ['/resources', '资源下载'],
  ['/materials', '素材库'],
  ['/activities', '活动'],
  ['/calendar', '日历'],
  ['/changelog', '更新日志'],
  ['/status', '服务器状态'],
  ['/members', '成员名录'],
  ['/login', '登录'],
]

export function titleForPath(pathname: string): string {
  for (const [prefix, title] of TITLES) {
    if (pathname === prefix || pathname.startsWith(prefix + '/')) return `${title} · ${SITE}`
  }
  return pathname === '/' ? `${SITE} · 原版生存服务器` : SITE
}
