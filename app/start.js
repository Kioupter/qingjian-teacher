/* 青笺 v2.0 · 基于 @赛博老爸 教师班主任工作台，非商业许可见 LICENSE。改动见版本与修改说明。 */
function boot() {
  S = load();
  // 题目图片在 IndexedDB 里，异步读出来；读完如果正停在题目相关的页面，刷新一下
  IMG.load().then(function () { if (S && S.settings.onboarded && (/^q/.test(UI.page) || ['english','notebook','insights'].includes(UI.page)) && !$('#modalHost').innerHTML) UI.rerender(); });
  // 课件的素材也在 IndexedDB 里；读完如果正停在课件、备课页面，刷新一下缩略图
  ASSET.load().then(function () { if (S && S.settings.onboarded && (UI.page === 'cw' || UI.page === 'prep' || UI.page === 'honor') && !$('#modalHost').innerHTML && !CK.play && !HN.play) UI.rerender(); });
  if (!S || !S.settings.onboarded) { S = defaultState(); showWelcome(); return; }
  UI.shell();
  var h = (location.hash || '').replace('#/', '');
  UI.go(UI.pages[h] ? h : 'english');
  if (S.from) {   // 刚从旧版接过来的数据：提示一次，并存成新版
    var msg = { 'v1.1': '已把班主任工作台 v1.1 的数据升级到新版：原来的班设为班主任班，学生、座位、成绩、考勤都在', 'rk': '已接上任课教师工作台的数据。在班级栏点「班主任」，设置你当班主任的班', 'merge': '已把班主任工作台 v1.1 和任课教师工作台的数据合并到一起：' + (hrCls() ? hrCls().name : '') + ' 设为班主任班', 'demo': '已载入新版示例数据' }[S.from];
    delete S.from; save(true);
    if (msg) setTimeout(function () { UI.toast(msg, 6000); }, 900);
  }
  if (!Store.ok()) setTimeout(function () { UI.toast('浏览器禁止了本地存储，关闭页面前请到设置里导出备份'); }, 800);
}
window.addEventListener('hashchange', function () {
  var h = (location.hash || '').replace('#/', '');
  if (S && S.settings.onboarded && UI.pages[h] && h !== UI.page) UI.go(h);
});
boot();

