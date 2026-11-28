/* 印刷の確認用の回答（架空。実在の人物・数値ではありません）。 */
const rich = require('./rich-state.js');
function base() {
  return {
    stepId: 'print', hist: [], done: {}, checked: {}, notice: '', seq: 8, rosterSub: null,
    print: { mode: 'paper', dx: 0, dy: 0, flip: false, guide: false },
    tri: {}, sp: { rel: '', birth: '', seikei: null, res: null, income: null, senju: null, dis: 'none' },
    me: { headMe: 'yes', headRel: '', sub: 'no', birth: '1986-03-04', income: { mode: 'salary', amount: 5000000, bracket: 'gt163_le677' }, dis: 'none', kafu: 'none', kinro: 'no' },
    people: [], others: []
  };
}
// 全部の欄がうまるように、いろいろな人を入れた回答
function full() {
  const s = base();
  s.tri = { sp: 'yes', dep: 'yes', kid: 'yes', other: 'yes', dis: 'yes', kafu: 'no', kinro: 'no', self: 'yes' };
  s.me = { headMe: 'no', headRel: '父', sub: 'no', birth: '1985-05-05', income: { mode: 'salary', amount: 5000000, bracket: 'gt163_le677' }, dis: 'spec', kafu: 'none', kinro: 'no' };
  s.sp = { rel: '妻', birth: '1990-04-02', seikei: 'yes', res: 'abroad', income: { mode: 'salary', amount: 900000, bracket: 'le136' }, senju: 'no', dis: 'gen' };
  s.people = [
    { id: 'p1', kind: 'dep', rel: '父', birth: '1952-08-20', seikei: 'yes', res: 'home', income: { mode: 'other', salary: 0, pension: 1500000, pension65: true }, senju: 'no', dis: 'spec' },
    { id: 'p2', kind: 'dep', rel: '母', birth: '1950-11-03', seikei: 'yes', res: 'away', income: { mode: 'salary', amount: 0 }, senju: 'no', dis: 'gen' },
    { id: 'p3', kind: 'dep', rel: '子', birth: '2006-06-15', seikei: 'yes', res: 'home', income: { mode: 'salary', amount: 1200000, bracket: 'le136' }, senju: 'no', dis: 'none' },
    { id: 'p4', kind: 'dep', rel: '義母', birth: '1962-01-20', seikei: 'yes', res: 'abroad', nonres30: 'study', income: { mode: 'salary', amount: 0 }, senju: 'no', dis: 'none' },
    { id: 'p5', kind: 'kid', rel: '子', birth: '2013-12-31', seikei: 'yes', res: 'home', income: { mode: 'none' }, senju: 'no', dis: 'gen' },
    { id: 'p6', kind: 'kid', rel: '孫', birth: '2020-09-01', seikei: 'yes', res: 'abroad', income: { mode: 'none' }, senju: 'no', dis: 'none' }
  ];
  s.others = [
    { id: 'o1', rel: '子', birth: '2010-01-01', who: '配偶者', more: 'yes' },
    { id: 'o2', rel: '母', birth: '1955-01-01', who: '配偶者', more: 'no' }
  ];
  return s;
}
function simple() { const s = base(); s.tri = { sp: 'no', dep: 'no', kid: 'no', other: 'no', dis: 'no', kafu: 'no', kinro: 'no', self: 'no' }; return s; }
function kafuKinro() {
  const s = base();
  s.tri = { sp: 'no', dep: 'no', kid: 'no', other: 'no', dis: 'no', kafu: 'yes', kinro: 'yes', self: 'yes' };
  s.me = Object.assign(s.me, { kafu: 'kafu', kinro: 'yes', income: { mode: 'salary', amount: 1000000, bracket: 'le136' } });
  return s;
}
function textMode() { const s = full(); s.print = { mode: 'text', dx: 1.5, dy: -1, flip: false, guide: true }; return s; }
function overflow() {
  const s = full();
  s.people = s.people.concat([
    { id: 'p7', kind: 'dep', rel: '祖父', birth: '1948-03-03', seikei: 'yes', res: 'home', income: { mode: 'none' }, senju: 'no', dis: 'none' },
    { id: 'p8', kind: 'kid', rel: '子', birth: '2022-04-01', seikei: 'yes', res: 'home', income: { mode: 'none' }, senju: 'no', dis: 'none' }
  ]);
  return s;
}
module.exports = { full, simple, kafuKinro, textMode, overflow };

