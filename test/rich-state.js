/* 画面を一通り回すためのサンプル回答（架空。実在の人物や数値ではありません）。 */
function richState() {
  return {
    stepId: 'intro', hist: [], done: {}, checked: {}, notice: '', seq: 4,
    tri: { sp: 'yes', dep: 'yes', kid: 'yes', other: 'yes', dis: 'yes', kafu: 'yes', kinro: 'yes', self: 'yes' },
    me: { headMe: 'no', headRel: '父', sub: 'no', birth: '1985-05-05', income: { mode: 'salary', amount: 5000000, bracket: 'gt163_le677' }, dis: 'gen', kafu: 'kafu', kinro: 'yes' },
    sp: { rel: '妻', birth: '1990-04-02', seikei: 'yes', res: 'home', income: { mode: 'salary', amount: 1300000, bracket: 'le136' }, senju: 'no', dis: 'none' },
    people: [
      { id: 'p1', kind: 'dep', rel: '父', birth: '1952-08-20', seikei: 'yes', res: 'home', income: { mode: 'other', salary: 1000000, pension: 1500000, pension65: true }, senju: 'no', dis: 'none' },
      { id: 'p2', kind: 'dep', rel: '義母', birth: '1960-01-01', seikei: 'yes', res: 'abroad', nonres30: 'ryu', income: { mode: 'salary', amount: 0, }, senju: 'no', dis: 'none' },
      { id: 'p3', kind: 'kid', rel: '子', birth: '2006-05-05', seikei: 'yes', res: 'home', income: { mode: 'salary', amount: 1500000, bracket: 'gt136_le169' }, senju: 'no', dis: 'none' },
      { id: 'p4', kind: 'kid', rel: '孫', birth: '2018-09-01', seikei: 'yes', res: 'home', income: { mode: 'none' }, senju: 'no', dis: 'none' }
    ],
    others: [
      { id: 'o1', rel: '子', birth: '2010-01-01', who: '配偶者', more: 'yes' },
      { id: 'o2', rel: '母', birth: '1955-01-01', who: '配偶者', more: 'no' }
    ],
    rosterSub: null
  };
}
module.exports = richState;
