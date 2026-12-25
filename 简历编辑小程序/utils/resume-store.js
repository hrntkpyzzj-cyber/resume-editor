const STORAGE_KEY = 'resume_editor_data_v1';
const DEFAULT_PHOTO = '/assets/portrait.jpg';

function createDefaultResume() {
  return {
    photo: DEFAULT_PHOTO,
    name: '林知远',
    jobTarget: '实习岗：数据分析、数据统计、运营',
    phone: '139-0000-1234',
    email: 'linzhiyuan@example.com',
    city: '杭州、上海、深圳',
    status: '本科在读（27届毕业生）',
    age: '22',
    gender: '男',
    nation: '汉族',
    origin: '浙江杭州',
    politics: '群众',
    preset: 'leftNavy',
    education: [
      { school: '江南大学', degree: '本科', major: '统计学', period: '2024.09-至今' }
    ],
    works: [
      {
        org: '杭州市滨江区西兴街道长河社区居委会',
        role: '行政助理',
        period: '2025.07-2025.08',
        bullets: [
          { text: '担任教员协助组织小学生暑期夏令营的活动设计、执行和课程教学' },
          { text: '社区环境整治期间参与沿街商铺与住户的安全隐患排查、调研及记录统计并做简要分析' },
          { text: '实习期间协助编辑社区公众号推文' }
        ]
      }
    ],
    projects: [
      {
        title: '基于机器学习特征提取与时序建模的电商销量区间预测',
        period: '2026.09-至今',
        bullets: [
          { text: '构建公开电商销售与节假日数据集，完成 ARIMA 与季节性分解基线建模及样本外检验' },
          { text: '以波动与趋势特征为桥梁融合 PCA、9 类机器学习模型与 PyTorch LSTM，销量区间预测 MSE 较基线降约 22%；在研多因素特征 → 时序建模 → 销量区间预测框架' },
          { text: '技术栈：Python（pandas / sklearn / PyTorch / statsmodels）· R（tseries / TSA）' }
        ]
      }
    ],
    awards: [
      { text: '2025年"长三角杯"数据分析竞赛省级二等奖' },
      { text: '2026年"启航杯"数据挖掘挑战赛国家级二等奖' },
      { text: '2026年3月"创新杯"大学生创业计划竞赛校级金奖' },
      { text: '2026年全国大学生数学建模竞赛（浙江省）省级一等奖' }
    ],
    skills: [
      { text: '熟练使用 R studio 进行数据分析，拟合模型及检验' },
      { text: '会用 SPSS，MATLAB 等统计软件' },
      { text: '掌握三大办公软件的使用' }
    ],
    evaluation: [
      { text: '可塑性强，性格外向喜欢交流，执行力高，责任心强' },
      { text: '热爱并精通风光、人像摄影，活动摄影；在校期间参与多次活动拍摄，曾受邀为校内社团活动拍摄' }
    ]
  };
}

function normalizeResume(raw) {
  const base = createDefaultResume();
  if (!raw || typeof raw !== 'object') return base;
  const merged = Object.assign({}, base, raw);
  merged.photo = typeof merged.photo === 'string' && merged.photo ? merged.photo : DEFAULT_PHOTO;
  const listKeys = ['education', 'works', 'projects', 'awards', 'skills', 'evaluation'];
  listKeys.forEach(function (key) {
    if (!Array.isArray(merged[key])) merged[key] = base[key];
  });
  merged.works.forEach(function (item) {
    if (!Array.isArray(item.bullets)) item.bullets = [];
  });
  merged.projects.forEach(function (item) {
    if (!Array.isArray(item.bullets)) item.bullets = [];
  });
  if (!merged.preset) merged.preset = 'leftNavy';
  return merged;
}

function loadResume() {
  try {
    const saved = wx.getStorageSync(STORAGE_KEY);
    if (saved) return normalizeResume(saved);
  } catch (err) {
    console.warn('读取本地简历失败', err);
  }
  return createDefaultResume();
}

function saveResume(resume) {
  try {
    wx.setStorageSync(STORAGE_KEY, resume);
    return true;
  } catch (err) {
    console.warn('保存本地简历失败', err);
    return false;
  }
}

function resetResume() {
  const fresh = createDefaultResume();
  saveResume(fresh);
  return fresh;
}

const PRESETS = [
  { key: 'leftNavy', name: '左侧深蓝栏', desc: '双栏 · 经典稳重', color: '#1a3a5c' },
  { key: 'topBanner', name: '顶部横幅', desc: '横幅 · 清晰醒目', color: '#244b78' },
  { key: 'arcHeader', name: '弧形页头', desc: '弧线 · 现代简洁', color: '#1e4e79' }
];

module.exports = {
  DEFAULT_PHOTO: DEFAULT_PHOTO,
  PRESETS: PRESETS,
  createDefaultResume: createDefaultResume,
  normalizeResume: normalizeResume,
  loadResume: loadResume,
  saveResume: saveResume,
  resetResume: resetResume
};
