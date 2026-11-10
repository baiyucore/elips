const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const demoDir = path.resolve(repoRoot, '../elpis-demo');

if (!fs.existsSync(demoDir)) {
	console.log('skip: 同级 elpis-demo 不存在，model 在业务仓，无法对比 getList');
	process.exit(0);
}

process.chdir(demoDir);

const KoaProjectService = require(path.join(repoRoot, 'app/service/project.js'))({});
const koaList = new KoaProjectService().getList({});

const { ModelService } = require(path.join(repoRoot, 'dist/modules/project/model.service.js'));
const { ProjectService } = require(path.join(repoRoot, 'dist/modules/project/project.service.js'));
const nestList = new ProjectService(new ModelService()).getList({});

const koaJson = JSON.stringify(koaList);
const nestJson = JSON.stringify(nestList);
const matched = koaJson === nestJson;

console.log('[1.0] keys', koaList.map((item) => item.key), 'json.length', koaJson.length);
console.log('[Nest] keys', nestList.map((item) => item.key), 'json.length', nestJson.length);
console.log('match: ' + matched);

if (!matched || koaList.length === 0 || nestList.length === 0 || koaJson.length === 2 || nestJson.length === 2) {
	process.exit(1);
}
