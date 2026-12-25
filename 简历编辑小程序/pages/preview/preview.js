const store = require('../../utils/resume-store');

Page({
  data: {
    resume: store.loadResume(),
    presets: store.PRESETS,
    showFeeModal: false,
    priceYuan: 3
  },

  onShow() {
    this.setData({ resume: store.loadResume() });
  },

  switchPreset(event) {
    const key = event.currentTarget.dataset.key;
    const resume = Object.assign({}, this.data.resume, { preset: key });
    store.saveResume(resume);
    this.setData({ resume: resume });
  },

  openFeeModal() {
    this.setData({ showFeeModal: true });
  },

  closeFeeModal() {
    this.setData({ showFeeModal: false });
  },

  noop() {},

  goBack() {
    wx.navigateBack();
  }
});
