# Next.js + MySQL Login Demo

一个简单的 React/Next.js 工程，使用 MySQL 保存账号密码，支持 Docker Compose 一键启动。

## 功能

- 漂亮的登录页
- MySQL `users` 表保存账号和 bcrypt 密码哈希
- 登录成功后进入文件上传页
- 目前支持上传图片和 PDF
- 上传文件保存到工程 `upload` 文件夹，文件名格式为 `原文件名_时间戳.扩展名`
- 上传成功后进入编辑模式
- 编辑模式包含左侧缩略图、中间当前页预览、右侧 OCR 识别结果
- HTTP-only Cookie 保存登录态
- Docker 开发热更新：`web` + `mysql`
- Docker 生产构建：独立 compose 文件保留部署模式

## 默认账号

```text
邮箱：admin@example.com
密码：admin123456
```

首次登录时应用会自动创建 `users` 表并写入默认管理员账号。MySQL 容器首次初始化时也会执行 `database/schema.sql` 创建表结构。

## 表结构

```sql
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(100) NOT NULL DEFAULT 'User',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_login_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## 本地开发

需要先准备一个 MySQL，并按 `.env.example` 配置环境变量。

```bash
npm install
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000)。

## Docker 开发启动

确保 Docker Desktop 已启动，然后执行：

```bash
docker compose up --build -d
```

访问 [http://localhost:3000](http://localhost:3000)。

当前默认 Docker 模式运行 `npm run dev`，并把本地源码挂载进容器。修改 `src`、`public`、配置文件后，Next.js 会自动热更新或重启开发服务。

上传文件会保存到当前工程的 `upload` 目录。OCR 在浏览器端执行，首次识别时浏览器会加载 OCR 运行资源，可能需要等待一小会儿。

停止服务：

```bash
docker compose down
```

如果要清空数据库数据：

```bash
docker compose down -v
```

## Docker 生产构建

如果要验证生产镜像和生产构建：

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

生产 Compose 会把本地 `./upload` 挂载到容器 `/app/upload`，上传文件仍会保存在工程目录下。

停止生产服务：

```bash
docker compose -f docker-compose.prod.yml down
```

## 常用校验

```bash
npm run lint
npm run build
npm audit --omit=dev
docker compose config
docker compose -f docker-compose.prod.yml config
```
