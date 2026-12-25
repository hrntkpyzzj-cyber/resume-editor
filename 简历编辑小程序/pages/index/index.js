const store = require('../../utils/resume-store');

const TABS = [
  { key: 'basic', label: '基本信息' },
  { key: 'education', label: '教育经历' },
  { key: 'works', label: '工作经历' },
  { key: 'projects', label: '项目研究' },
  { key: 'awards', label: '获奖荣誉' },
  { key: 'skills', label: '专业技能' },
  { key: 'evaluation', label: '个人评价' },
  { key: 'style', label: '版式' }
];

function emptyItem(group) {
  if (group === 'education') return { school: '', degree: '本科', major: '', period: '' };
  if (group === 'works' || group === 'projects') {
    return { org: '', role: '', title: '', period: '', bullets: [{ text: '' }] };
  }
  return { text: '' };
}

Page({
  data: {
    tabs: TABS,
    activeTab: 'basic',
    presets: store.PRESETS,
    resume: store.loadResume(),
    saveStatus: '已自动保存',
    showFeeModal: false,
    priceYuan: 3
  },

  onLoad() {
    this.setData({ resume: store.loadResume() });
  },

  switchTab(event) {
    this.setData({ activeTab: event.currentTarget.dataset.tab });
  },

  scheduleSave() {
    this.setData({ saveStatus: '保存中…' });
    if (this._timer) clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      const ok = store.saveResume(this.data.resume);
      this.setData({ saveStatus: ok ? '已自动保存' : '保存失败，请重试' });
    }, 350);
  },

  onFieldInput(event) {
    const field = event.currentTarget.dataset.field;
    this.setData({ ['resume.' + field]: event.detail.value }, this.scheduleSave);
  },

  onItemInput(event) {
    const group = event.currentTarget.dataset.group;
    const index = Number(event.currentTarget.dataset.index);
    const field = event.currentTarget.dataset.field;
    this.setData({
      ['resume.' + group + '[' + index + '].' + field]: event.detail.value
    }, this.scheduleSave);
  },

  onBulletInput(event) {
    const group = event.currentTarget.dataset.group;
    const i = Number(event.currentTarget.dataset.i);
    const j = Number(event.currentTarget.dataset.j);
    this.setData({
      ['resume.' + group + '[' + i + '].bullets[' + j + '].text']: event.detail.value
    }, this.scheduleSave);
  },

  addItem(event) {
    const group = event.currentTarget.dataset.group;
    const list = this.data.resume[group].concat([emptyItem(group)]);
    this.setData({ ['resume.' + group]: list }, this.scheduleSave);
  },

  removeItem(event) {
    const group = event.currentTarget.dataset.group;
    const index = Number(event.currentTarget.dataset.index);
    wx.showModal({
      title: '删除这一段？',
      content: '删除后可以通过「恢复默认示例」找回初始内容。',
      success: (res) => {
        if (!res.confirm) return;
        const list = this.data.resume[group].slice();
        list.splice(index, 1);
        this.setData({ ['resume.' + group]: list }, this.scheduleSave);
      }
    });
  },

  addBullet(event) {
    const group = event.currentTarget.dataset.group;
    const i = Number(event.currentTarget.dataset.i);
    const key = 'resume.' + group + '[' + i + '].bullets';
    const bullets = this.data.resume[group][i].bullets.concat([{ text: '' }]);
    this.setData({ [key]: bullets }, this.scheduleSave);
  },

  removeBullet(event) {
    const group = event.currentTarget.dataset.group;
    const i = Number(event.currentTarget.dataset.i);
    const j = Number(event.currentTarget.dataset.j);
    const bullets = this.data.resume[group][i].bullets.slice();
    bullets.splice(j, 1);
    this.setData({
      ['resume.' + group + '[' + i + '].bullets']: bullets
    }, this.scheduleSave);
  },

  choosePhoto() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempPath = res.tempFiles[0].tempFilePath;
        wx.compressImage({
          src: tempPath,
          quality: 85,
          success: (compressed) => {
            wx.saveFile({
              tempFilePath: compressed.tempFilePath,
              success: (saved) => {
                this.setData({ 'resume.photo': saved.savedFilePath }, this.scheduleSave);
                wx.showToast({ title: '照片已更新', icon: 'success' });
              },
              fail: () => {
                this.setData({ 'resume.photo': compressed.tempFilePath }, this.scheduleSave);
              }
            });
          },
          fail: () => {
            this.setData({ 'resume.photo': tempPath }, this.scheduleSave);
          }
        });
      }
    });
  },

  choosePreset(event) {
    this.setData({ 'resume.preset': event.currentTarget.dataset.key }, this.scheduleSave);
  },

  resetAll() {
    wx.showModal({
      title: '恢复默认示例？',
      content: '将覆盖当前编辑内容和照片，恢复为校对后的示例简历。',
      success: (res) => {
        if (!res.confirm) return;
        this.setData({ resume: store.resetResume(), saveStatus: '已自动保存' });
        wx.showToast({ title: '已恢复默认', icon: 'success' });
      }
    });
  },

  openFeeModal() {
    this.setData({ showFeeModal: true });
  },

  closeFeeModal() {
    this.setData({ showFeeModal: false });
  },

  noop() {},

  goPreview() {
    store.saveResume(this.data.resume);
    wx.navigateTo({ url: '/pages/preview/preview' });
  }
});
