"use strict";
/**
 * Mock 数据种子脚本 - 生成候选人简历测试数据
 * 用法: npx tsx src/seed.ts
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const uuid_1 = require("uuid");
const database_1 = __importStar(require("./database"));
// ======== 候选人 Mock 数据 ========
const mockResumes = [
    {
        candidate_name: '张三',
        email: 'zhangsan@example.com',
        phone: '13800138001',
        position: '高级前端工程师',
        salary_min: 25000,
        salary_max: 35000,
        experience_years: 5,
        skills: ['React', 'TypeScript', 'Vue', 'Node.js', 'Webpack'],
        education: '本科 - 浙江大学 计算机科学',
        raw_content: `张三
高级前端工程师 | 5年经验
联系方式: zhangsan@example.com | 13800138001

教育背景:
浙江大学 - 计算机科学与技术 (本科, 2015-2019)

工作经历:
2022.03 - 至今  字节跳动 | 高级前端工程师
- 负责抖音Web端核心模块开发，使用React + TypeScript
- 主导性能优化项目，首屏加载时间降低40%
- 搭建前端监控平台，覆盖错误捕获、性能指标、用户行为

2019.07 - 2022.02  腾讯 | 前端工程师
- 参与微信小程序开发框架建设
- 开发内部组件库，覆盖30+通用组件
- 使用Vue3重构管理后台，提升开发效率

技能: React, TypeScript, Vue, Node.js, Webpack, Git, CI/CD
期望薪资: 25K-35K`,
        ai_summary: JSON.stringify({
            name: '张三',
            summary: '5年前端经验，字节跳动和腾讯背景，精通React/Vue全栈，性能优化能力突出',
            experience_years: 5,
            salary_min: 25000,
            salary_max: 35000,
            skills: ['React', 'TypeScript', 'Vue', 'Node.js', 'Webpack'],
            education: '本科 - 浙江大学',
            highlights: ['字节跳动高级前端', '首屏性能优化40%', '前端监控平台搭建'],
            score: 88,
            detailed_summary: '张三拥有5年前端开发经验，先后在腾讯和字节跳动任职。熟练掌握React和Vue生态，在性能优化和工程化方面有丰富实践。曾主导首屏优化项目和监控平台搭建，技术视野开阔，是高级前端岗位的优质候选人。'
        }),
        ai_score: 88,
        status: 'shortlisted',
    },
    {
        candidate_name: '李娜',
        email: 'lina@example.com',
        phone: '13900139002',
        position: '全栈工程师',
        salary_min: 30000,
        salary_max: 45000,
        experience_years: 7,
        skills: ['Java', 'Spring Boot', 'React', 'PostgreSQL', 'Docker', 'Kubernetes'],
        education: '硕士 - 清华大学 软件工程',
        raw_content: `李娜
全栈工程师 | 7年经验 | 求职中
邮箱: lina@example.com | 电话: 13900139002

教育背景:
清华大学 - 软件工程 (硕士, 2014-2017)
北京理工大学 - 计算机科学 (本科, 2010-2014)

工作经历:
2021.06 - 至今  阿里巴巴 | 高级全栈工程师
- 负责淘宝商家中台核心系统设计与开发
- 使用Java Spring Boot + React构建微服务架构
- 设计高并发库存系统，支撑双11峰值QPS 50万
- 推动团队DevOps实践，部署效率提升60%

2017.07 - 2021.05  美团 | 后端工程师
- 负责外卖订单系统核心模块
- 优化数据库查询，平均响应时间降低60%
- 参与容器化改造，迁移100+服务至K8s

技能: Java, Spring Boot, React, PostgreSQL, MySQL, Redis, Docker, K8s
期望薪资: 30K-45K`,
        ai_summary: JSON.stringify({
            name: '李娜',
            summary: '清华硕士，7年全栈经验，阿里+美团背景，擅长高并发系统和微服务架构',
            experience_years: 7,
            salary_min: 30000,
            salary_max: 45000,
            skills: ['Java', 'Spring Boot', 'React', 'PostgreSQL', 'Docker', 'Kubernetes'],
            education: '硕士 - 清华大学',
            highlights: ['双11峰值QPS 50万', '清华硕士', 'DevOps部署效率提升60%'],
            score: 95,
            detailed_summary: '李娜拥有清华大学软件工程硕士学历和7年全栈开发经验。在阿里巴巴负责商家中台核心系统，具备高并发系统设计能力。在美团期间完成了容器化改造。技术栈全面，领导力突出，是高级全栈岗位顶级候选人。'
        }),
        ai_score: 95,
        status: 'shortlisted',
    },
    {
        candidate_name: '王建军',
        email: 'wjj@example.com',
        phone: '13700137003',
        position: 'Python后端工程师',
        salary_min: 18000,
        salary_max: 25000,
        experience_years: 3,
        skills: ['Python', 'Django', 'Flask', 'MySQL', 'Redis', 'Docker'],
        education: '本科 - 武汉大学 信息管理',
        raw_content: `王建军
Python后端工程师 | 3年经验
wjj@example.com | 13700137003

教育: 武汉大学 信息管理与系统 (本科, 2017-2021)

经历:
2021.07 - 至今  网易 | Python后端工程师
- 开发网易云音乐推荐系统后端API
- 使用Django + Celery处理异步任务
- Redis缓存优化，热点数据命中率提升至95%

实习:
2020.07 - 2021.03 小米 | 后端实习生
- 参与IoT平台数据处理模块开发

技能: Python, Django, Flask, MySQL, Redis, Celery, Docker
期望: 18K-25K`,
        ai_summary: JSON.stringify({
            name: '王建军',
            summary: '3年Python后端，网易背景，擅长Django和缓存优化',
            experience_years: 3,
            salary_min: 18000,
            salary_max: 25000,
            skills: ['Python', 'Django', 'Flask', 'MySQL', 'Redis', 'Docker'],
            education: '本科 - 武汉大学',
            highlights: ['网易云音乐推荐系统', 'Redis缓存命中率95%'],
            score: 72,
            detailed_summary: '王建军本科毕业于武汉大学，3年Python后端经验。在网易负责云音乐推荐系统后端，具备Django和缓存优化经验。整体技术栈较专注Python生态，适合中级后端岗位。'
        }),
        ai_score: 72,
        status: 'new',
    },
    {
        candidate_name: '陈晓琳',
        email: 'chenxl@example.com',
        phone: '15800158004',
        position: 'UI/UX 设计师',
        salary_min: 20000,
        salary_max: 30000,
        experience_years: 4,
        skills: ['Figma', 'Sketch', 'Adobe XD', 'CSS', 'Design System', '用户研究'],
        education: '本科 - 中国美术学院 视觉传达',
        raw_content: `陈晓琳
UI/UX 设计师 | 4年经验
chenxl@example.com | 15800158004

教育: 中国美术学院 视觉传达设计 (本科)

经历:
2022.01 - 至今 蚂蚁集团 | 高级UI设计师
- 负责支付宝生活频道UI改版，DAU提升15%
- 建立设计规范系统，统一30+页面视觉风格
- 主导用户调研，完成20+场可用性测试

2020.03 - 2021.12 小红书 | UI设计师
- 负责社区改版项目的视觉设计
- 产出100+高保真原型

技能: Figma, Sketch, Adobe XD, CSS, Design System
期望: 20K-30K`,
        ai_summary: JSON.stringify({
            name: '陈晓琳',
            summary: '4年UI/UX设计师，蚂蚁和小红书背景，擅长设计系统和用户调研',
            experience_years: 4,
            salary_min: 20000,
            salary_max: 30000,
            skills: ['Figma', 'Sketch', 'Adobe XD', 'CSS', 'Design System', '用户研究'],
            education: '本科 - 中国美术学院',
            highlights: ['支付宝生活频道DAU提升15%', '设计规范系统建设'],
            score: 80,
            detailed_summary: '陈晓琳毕业于中国美术学院，4年UI/UX设计经验。在蚂蚁集团和小红书积累了丰富的移动端设计经验，擅长设计系统建设和用户研究。',
        }),
        ai_score: 80,
        status: 'reviewed',
    },
    {
        candidate_name: '刘伟',
        email: 'liuwei@example.com',
        phone: '13600136005',
        position: 'DevOps 工程师',
        salary_min: 28000,
        salary_max: 40000,
        experience_years: 6,
        skills: ['Kubernetes', 'Docker', 'AWS', 'Terraform', 'Jenkins', 'Python', 'Shell'],
        education: '本科 - 华中科技大学 网络工程',
        raw_content: `刘伟
DevOps 工程师 | 6年经验
liuwei@example.com | 13600136005

教育: 华中科技大学 网络工程 (本科, 2014-2018)

经历:
2021.01 - 至今 华为云 | 高级DevOps工程师
- 负责华为云容器服务CCE的运维和优化
- 管理2000+节点K8s集群，保障99.99%可用性
- 设计CI/CD流水线，日均构建3000+次
- Terraform自动化基础设施，节省30%运维人力

2018.07 - 2020.12 百度 | 运维工程师
- 负责百度搜索核心集群运维
- 编写监控告警脚本，故障MTTR降低50%

技能: K8s, Docker, AWS, Terraform, Jenkins, Prometheus, Grafana
期望: 28K-40K`,
        ai_summary: JSON.stringify({
            name: '刘伟',
            summary: '6年DevOps经验，华为云+百度背景，大规模K8s集群管理专家',
            experience_years: 6,
            salary_min: 28000,
            salary_max: 40000,
            skills: ['Kubernetes', 'Docker', 'AWS', 'Terraform', 'Jenkins', 'Python', 'Shell'],
            education: '本科 - 华中科技大学',
            highlights: ['2000+节点K8s管理', '99.99%可用性', 'MTTR降低50%'],
            score: 85,
            detailed_summary: '刘伟6年运维/DevOps经验，在华为云和百度积累了大规模集群管理能力。擅长K8s、IaC自动化和监控体系搭建。是DevOps岗位的强力候选人。',
        }),
        ai_score: 85,
        status: 'shortlisted',
    },
    {
        candidate_name: '赵雅婷',
        email: 'zhaoyating@example.com',
        phone: '18900189006',
        position: '数据分析师',
        salary_min: 15000,
        salary_max: 22000,
        experience_years: 2,
        skills: ['Python', 'SQL', 'Tableau', 'Excel', 'Pandas', '统计分析'],
        education: '硕士 - 北京大学 统计学',
        raw_content: `赵雅婷
数据分析师 | 2年经验
zhaoyating@example.com | 18900189006

教育:
北京大学 统计学 (硕士, 2020-2022)
中山大学 数学 (本科, 2016-2020)

经历:
2022.07 - 至今 京东 | 数据分析师
- 负责京东零售用户增长数据分析
- 搭建用户分层模型，促活率提升12%
- 使用Tableau构建管理层数据看板

技能: Python, SQL, Tableau, Pandas, 统计分析, A/B测试
期望: 15K-22K`,
        ai_summary: JSON.stringify({
            name: '赵雅婷',
            summary: '北大统计硕士，2年数据分析经验，擅长用户增长分析和数据可视化',
            experience_years: 2,
            salary_min: 15000,
            salary_max: 22000,
            skills: ['Python', 'SQL', 'Tableau', 'Excel', 'Pandas', '统计分析'],
            education: '硕士 - 北京大学',
            highlights: ['北大统计硕士', '用户促活率提升12%'],
            score: 70,
            detailed_summary: '赵雅婷北大统计硕士，京东2年数据分析经验，擅长用户增长分析和Tableau可视化。虽然工作年限较短，但学历背景和分析思维扎实。',
        }),
        ai_score: 70,
        status: 'new',
    },
    {
        candidate_name: 'Michael Chen',
        email: 'michael.chen@example.com',
        phone: '+1-650-123-4567',
        position: 'Machine Learning Engineer',
        salary_min: 40000,
        salary_max: 60000,
        experience_years: 8,
        skills: ['Python', 'PyTorch', 'TensorFlow', 'NLP', 'LLM', 'AWS SageMaker'],
        education: 'PhD - Stanford University, Computer Science',
        raw_content: `Michael Chen
Machine Learning Engineer | 8 years experience
michael.chen@example.com | +1-650-123-4567

Education:
Stanford University - PhD in Computer Science (2012-2016)
UC Berkeley - BS Computer Science (2008-2012)

Experience:
2020 - Present  Google DeepMind | Senior ML Engineer
- Lead team of 5 on large language model fine-tuning
- Developed novel attention mechanism, 15% improvement in BLEU score
- Published 3 papers at NeurIPS/ICML

2016 - 2020  Meta AI Research | ML Engineer
- Built NLP pipeline processing 10B+ tokens daily
- Contributed to PyTorch core optimization

Skills: Python, PyTorch, TensorFlow, NLP, LLM, Transformers, AWS SageMaker
Expected Salary: 40K-60K CNY/month`,
        ai_summary: JSON.stringify({
            name: 'Michael Chen',
            summary: 'Stanford PhD, 8年ML经验，Google DeepMind + Meta背景，LLM和NLP专家',
            experience_years: 8,
            salary_min: 40000,
            salary_max: 60000,
            skills: ['Python', 'PyTorch', 'TensorFlow', 'NLP', 'LLM', 'AWS SageMaker'],
            education: 'PhD - Stanford University',
            highlights: ['Stanford PhD', 'Google DeepMind', '3篇NeurIPS/ICML论文', 'LLM fine-tuning'],
            score: 98,
            detailed_summary: 'Michael Chen是Stanford CS PhD，在Google DeepMind和Meta AI Research积累了8年ML经验。擅长LLM和NLP，发表多篇顶会论文。是ML工程师岗位的顶尖候选人，但薪资期望较高。',
        }),
        ai_score: 98,
        status: 'interview',
    },
    {
        candidate_name: '孙鹏',
        email: 'sunpeng@example.com',
        phone: '13500135008',
        position: '产品经理',
        salary_min: 22000,
        salary_max: 32000,
        experience_years: 4,
        skills: ['需求分析', 'PRD撰写', 'Axure', '数据分析', '项目管理', '用户调研'],
        education: '本科 - 同济大学 工业工程',
        raw_content: `孙鹏
产品经理 | 4年经验
sunpeng@example.com | 13500135008

教育: 同济大学 工业工程 (本科)

经历:
2022 - 至今 拼多多 | 高级产品经理
- 负责拼多多社交电商核心功能迭代
- 主导拼小圈2.0改版，分享率提升25%
- 管理3人产品团队，对接20+研发

2020 - 2022 滴滴 | 产品经理
- 负责顺风车业务产品规划
- 推动安全功能上线，用户信任度提升显著

技能: 需求分析, PRD, Axure, 数据分析, Jira
期望: 22K-32K`,
        ai_summary: JSON.stringify({
            name: '孙鹏',
            summary: '4年产品经理，拼多多+滴滴背景，擅长社交电商和用户增长',
            experience_years: 4,
            salary_min: 22000,
            salary_max: 32000,
            skills: ['需求分析', 'PRD撰写', 'Axure', '数据分析', '项目管理', '用户调研'],
            education: '本科 - 同济大学',
            highlights: ['拼小圈分享率提升25%', '安全功能推动'],
            score: 76,
            detailed_summary: '孙鹏同济本科，4年产品经理经验。在拼多多负责社交电商核心功能，有团队管理经验。适合中高级产品经理岗位。',
        }),
        ai_score: 76,
        status: 'reviewed',
    },
    {
        candidate_name: '林小明',
        email: 'linxm@example.com',
        phone: '13100131009',
        position: 'iOS开发工程师',
        salary_min: 20000,
        salary_max: 28000,
        experience_years: 3,
        skills: ['Swift', 'Objective-C', 'SwiftUI', 'UIKit', 'Core Data', 'RxSwift'],
        education: '本科 - 厦门大学 软件工程',
        raw_content: `林小明
iOS开发工程师 | 3年经验
linxm@example.com | 13100131009

教育: 厦门大学 软件工程 (本科, 2017-2021)

经历:
2021.07 - 至今 快手 | iOS开发工程师
- 负责快手极速版核心模块开发
- 使用Swift重构Objective-C遗留代码
- 优化App启动时间，冷启动降低30%

技能: Swift, Objective-C, SwiftUI, UIKit, Core Data, RxSwift
期望: 20K-28K`,
        ai_summary: JSON.stringify({
            name: '林小明',
            summary: '3年iOS开发，快手背景，擅长Swift和性能优化',
            experience_years: 3,
            salary_min: 20000,
            salary_max: 28000,
            skills: ['Swift', 'Objective-C', 'SwiftUI', 'UIKit', 'Core Data', 'RxSwift'],
            education: '本科 - 厦门大学',
            highlights: ['快手极速版核心开发', '冷启动优化30%'],
            score: 68,
            detailed_summary: '林小明厦大本科，3年iOS经验。在快手负责极速版开发，具备代码重构和性能优化实践。适合中级iOS工程师岗位。',
        }),
        ai_score: 68,
        status: 'new',
    },
    {
        candidate_name: '黄丽华',
        email: 'huanglh@example.com',
        phone: '18600186010',
        position: '测试开发工程师',
        salary_min: 16000,
        salary_max: 24000,
        experience_years: 3,
        skills: ['Python', 'Selenium', 'Pytest', 'JMeter', 'SQL', 'CI/CD'],
        education: '本科 - 南京大学 软件工程',
        raw_content: `黄丽华
测试开发工程师 | 3年经验
huanglh@example.com | 18600186010

教育: 南京大学 软件工程 (本科)

经历:
2021 - 至今 携程 | 测试开发工程师
- 搭建自动化测试框架，覆盖率从40%提升至85%
- 编写性能测试脚本，发现并修复关键瓶颈
- 推动测试左移，Bug逃逸率降低60%

技能: Python, Selenium, Pytest, JMeter, SQL, CI/CD, Docker
期望: 16K-24K`,
        ai_summary: JSON.stringify({
            name: '黄丽华',
            summary: '3年测试开发，携程背景，擅长自动化测试框架搭建',
            experience_years: 3,
            salary_min: 16000,
            salary_max: 24000,
            skills: ['Python', 'Selenium', 'Pytest', 'JMeter', 'SQL', 'CI/CD'],
            education: '本科 - 南京大学',
            highlights: ['测试覆盖率提升至85%', 'Bug逃逸率降低60%'],
            score: 73,
            detailed_summary: '黄丽华南京大学本科，3年测试开发经验。在携程搭建了自动化测试框架并推动测试左移实践。对质量保障有较深理解。',
        }),
        ai_score: 73,
        status: 'rejected',
    },
    {
        candidate_name: '周杰',
        email: 'zhoujie@example.com',
        phone: '13200132011',
        position: 'Go后端工程师',
        salary_min: 30000,
        salary_max: 45000,
        experience_years: 6,
        skills: ['Go', 'gRPC', 'Kafka', 'Redis', 'MySQL', 'Kubernetes'],
        education: '硕士 - 上海交通大学 计算机',
        raw_content: `周杰
Go后端工程师 | 6年经验
zhoujie@example.com | 13200132011

教育:
上海交通大学 计算机科学 (硕士, 2015-2018)

经历:
2021 - 至今 B站 | 资深后端工程师
- 负责B站直播弹幕系统架构设计
- 单机百万连接长连接方案设计与实现
- 使用Go + gRPC构建微服务，QPS 100万+

2018 - 2021 PingCAP | 后端工程师
- 参与TiDB存储引擎开发
- 优化分布式事务性能

技能: Go, gRPC, Kafka, Redis, MySQL, K8s, 分布式系统
期望: 30K-45K`,
        ai_summary: JSON.stringify({
            name: '周杰',
            summary: '交大硕士，6年Go后端，B站+PingCAP背景，分布式系统架构专家',
            experience_years: 6,
            salary_min: 30000,
            salary_max: 45000,
            skills: ['Go', 'gRPC', 'Kafka', 'Redis', 'MySQL', 'Kubernetes'],
            education: '硕士 - 上海交通大学',
            highlights: ['百万连接弹幕系统', 'QPS 100万+', 'TiDB贡献者'],
            score: 92,
            detailed_summary: '周杰上海交大硕士，6年Go后端经验。在B站设计了百万连接的直播弹幕系统，曾参与TiDB存储引擎开发。分布式系统经验丰富，是高级后端岗位的顶尖选手。',
        }),
        ai_score: 92,
        status: 'shortlisted',
    },
    {
        candidate_name: '吴思远',
        email: 'wusiyuan@example.com',
        phone: '15000150012',
        position: '前端实习生',
        salary_min: 5000,
        salary_max: 8000,
        experience_years: 0,
        skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Git'],
        education: '本科在读 - 复旦大学 计算机',
        raw_content: `吴思远
前端实习生 | 应届
wusiyuan@example.com | 15000150012

教育: 复旦大学 计算机科学 (本科在读, 大三)

项目经历:
- 个人博客系统 (React + Express + MongoDB)
- 校园二手交易平台 (Vue3 + Firebase)
- GitHub: 500+ stars 开源项目贡献者

技能: HTML, CSS, JavaScript, React, Git
期望实习薪资: 5K-8K/月`,
        ai_summary: JSON.stringify({
            name: '吴思远',
            summary: '复旦大三在读，有个人项目和开源贡献经验，基础扎实',
            experience_years: 0,
            salary_min: 5000,
            salary_max: 8000,
            skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Git'],
            education: '本科在读 - 复旦大学',
            highlights: ['复旦计算机', 'GitHub 500+ stars', '多个独立项目'],
            score: 60,
            detailed_summary: '吴思远复旦大学计算机专业大三在读，有个人全栈项目和开源社区贡献经验。基础较好，适合前端实习岗位。',
        }),
        ai_score: 60,
        status: 'new',
    },
];
// ======== 面试 Mock 数据 ========
const mockInterviews = [
    {
        resumeIndex: 6, // Michael Chen
        scheduled_at: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), // 2天后
        duration_minutes: 60,
        status: 'scheduled',
        notes: 'ML岗位面试，重点考察LLM实践经验',
        zoom_meeting_id: '123456789',
        zoom_join_url: 'https://zoom.us/j/123456789',
        zoom_start_url: 'https://zoom.us/s/123456789',
        zoom_passcode: 'abc123',
    },
    {
        resumeIndex: 1, // 李娜
        scheduled_at: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(), // 5天后
        duration_minutes: 45,
        status: 'invite_sent',
        notes: '全栈岗位面试，关注系统设计能力',
        zoom_meeting_id: '987654321',
        zoom_join_url: 'https://zoom.us/j/987654321',
        zoom_start_url: 'https://zoom.us/s/987654321',
        zoom_passcode: 'xyz789',
    },
];
// ======== 执行种子 ========
function seed() {
    console.log('📦 初始化数据库...');
    (0, database_1.initializeDatabase)();
    // 清空现有数据 (可选)
    console.log('🗑️  清空现有数据...');
    database_1.default.exec('DELETE FROM transcriptions');
    database_1.default.exec('DELETE FROM interviews');
    database_1.default.exec('DELETE FROM resumes');
    // 插入简历
    console.log(`📄 插入 ${mockResumes.length} 份候选人简历...`);
    const insertResume = database_1.default.prepare(`
    INSERT INTO resumes (
      id, candidate_name, email, phone, position,
      salary_min, salary_max, experience_years,
      skills, education, raw_content, ai_summary, ai_score,
      source_email_subject, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
    const resumeIds = [];
    const now = new Date();
    for (let i = 0; i < mockResumes.length; i++) {
        const r = mockResumes[i];
        const id = (0, uuid_1.v4)();
        resumeIds.push(id);
        // 让创建时间分布在过去7天内
        const created = new Date(now.getTime() - Math.random() * 7 * 24 * 60 * 60 * 1000);
        insertResume.run(id, r.candidate_name, r.email, r.phone, r.position, r.salary_min, r.salary_max, r.experience_years, JSON.stringify(r.skills), r.education, r.raw_content, r.ai_summary, r.ai_score, `${r.candidate_name}的求职简历 - ${r.position}`, r.status, created.toISOString());
        console.log(`  ✅ ${r.candidate_name} (${r.position}) - 评分: ${r.ai_score} - 状态: ${r.status}`);
    }
    // 插入面试
    console.log(`\n🎥 插入 ${mockInterviews.length} 场面试...`);
    const insertInterview = database_1.default.prepare(`
    INSERT INTO interviews (
      id, resume_id, candidate_name, candidate_email,
      scheduled_at, duration_minutes, zoom_meeting_id,
      zoom_join_url, zoom_start_url, zoom_passcode,
      status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
    for (const iv of mockInterviews) {
        const resume = mockResumes[iv.resumeIndex];
        const interviewId = (0, uuid_1.v4)();
        insertInterview.run(interviewId, resumeIds[iv.resumeIndex], resume.candidate_name, resume.email, iv.scheduled_at, iv.duration_minutes, iv.zoom_meeting_id, iv.zoom_join_url, iv.zoom_start_url, iv.zoom_passcode, iv.status, iv.notes);
        console.log(`  ✅ ${resume.candidate_name} - ${iv.status} - ${new Date(iv.scheduled_at).toLocaleDateString()}`);
    }
    // 统计
    const totalResumes = database_1.default.prepare('SELECT COUNT(*) as c FROM resumes').get().c;
    const totalInterviews = database_1.default.prepare('SELECT COUNT(*) as c FROM interviews').get().c;
    console.log(`
🎉 Mock 数据插入完成！
   简历: ${totalResumes} 份
   面试: ${totalInterviews} 场
   
   状态分布:
   - 新简历(new): ${database_1.default.prepare("SELECT COUNT(*) as c FROM resumes WHERE status='new'").get().c}
   - 已审阅(reviewed): ${database_1.default.prepare("SELECT COUNT(*) as c FROM resumes WHERE status='reviewed'").get().c}
   - 入围(shortlisted): ${database_1.default.prepare("SELECT COUNT(*) as c FROM resumes WHERE status='shortlisted'").get().c}
   - 面试中(interview): ${database_1.default.prepare("SELECT COUNT(*) as c FROM resumes WHERE status='interview'").get().c}
   - 已拒绝(rejected): ${database_1.default.prepare("SELECT COUNT(*) as c FROM resumes WHERE status='rejected'").get().c}
`);
}
seed();
//# sourceMappingURL=seed.js.map