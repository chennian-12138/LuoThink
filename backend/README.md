# LuoThink2.0 文献搜索API后端

Python后端服务，用于文献搜索功能，集成OpenAlex API。

## 功能特性

- 🔍 **文献搜索**: 使用OpenAlex API搜索研究论文
- 📄 **论文详情**: 获取特定论文的详细信息
- 🔗 **相关论文**: 发现相关的研究论文
- 📊 **批量操作**: 单次请求获取多篇论文
- 🚀 **FastAPI**: 现代、快速、类型安全的Python Web框架
- 🔒 **CORS支持**: 跨域请求支持，便于前端集成
- 📋 **完整API文档**: 自动生成Swagger文档

## 技术栈

- **FastAPI**: 现代Web框架
- **httpx**: 异步HTTP客户端
- **pydantic**: 数据验证和序列化
- **Python 3.8+**: 编程语言

## 快速开始

### 1. 安装依赖

```bash
cd backend
pip install -r requirements.txt
```

### 2. 配置环境

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑配置文件
nano .env
```

### 3. 启动服务器

```bash
# 使用启动脚本
python start_server.py

# 或者直接运行
python -m app.main
```

服务器将在 `http://localhost:8000` 启动

## API端点

### 文献搜索
```
GET /api/v1/literature/search?q={query}&page={page}&per_page={per_page}
```

### 获取论文详情
```
GET /api/v1/literature/{paper_id}
```

### 获取相关论文
```
GET /api/v1/literature/{paper_id}/related?limit={limit}
```

### 批量获取论文
```
POST /api/v1/literature/batch
```

### 健康检查
```
GET /health
GET /api/v1/health
```

## 使用示例

### 搜索论文
```python
import httpx

async def search_papers():
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "http://localhost:8000/api/v1/literature/search",
            params={"q": "machine learning", "page": 1, "per_page": 10}
        )
        data = response.json()
        print(f"找到 {data['total_count']} 篇论文")
        for paper in data['papers']:
            print(f"- {paper['title']} ({paper['publication_year']})")
```

## 项目结构

```
backend/
├── app/
│   ├── core/           # 核心配置
│   ├── modules/        # 功能模块
│   │   └── literature/ # 文献模块
│   ├── api/           # API路由
│   └── main.py        # 应用入口
├── requirements.txt   # 依赖列表
├── .env.example      # 环境变量模板
├── start_server.py   # 启动脚本
└── test_api.py       # API测试脚本
```

## 测试

运行测试脚本验证API功能：

```bash
python test_api.py
```

## 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `DEBUG` | 调试模式 | `true` |
| `HOST` | 服务器主机 | `0.0.0.0` |
| `PORT` | 服务器端口 | `8000` |
| `CORS_ORIGINS` | CORS允许的源 | `http://localhost:3000` |
| `OPENALEX_API_BASE_URL` | OpenAlex API地址 | `https://api.openalex.org` |
| `LOG_LEVEL` | 日志级别 | `INFO` |

## 开发指南

### 添加新模块

1. 在 `app/modules/` 创建新模块目录
2. 实现模型、服务、路由
3. 在 `app/api/v1/api.py` 中注册路由

### 代码规范

- 使用类型注解
- 遵循PEP 8规范
- 添加适当的错误处理
- 编写单元测试

## 部署

### 生产环境配置

1. 设置 `DEBUG=false`
2. 配置适当的 `CORS_ORIGINS`
3. 使用环境变量管理敏感信息
4. 考虑添加Redis缓存

### Docker部署（可选）

```dockerfile
FROM python:3.9-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["python", "start_server.py"]
```

## 故障排除

### 常见问题

1. **端口被占用**: 修改 `.env` 中的 `PORT` 值
2. **CORS错误**: 检查 `CORS_ORIGINS` 配置
3. **API请求失败**: 验证OpenAlex API是否可用

### 日志查看

服务器日志会显示详细的错误信息，便于调试。

## 贡献

欢迎提交Issue和Pull Request！

## 许可证

MIT License
