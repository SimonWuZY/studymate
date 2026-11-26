# 小芽学习独立后端

技术栈：**Hono + TypeScript + Vercel Functions + Supabase Auth / Postgres / Storage**。与 Expo 前端完全分离，可独立安装、测试、启动和部署。

## 已实现业务

- 账号＋密码＋确认密码注册，注册后直接登录；账号＋密码登录、刷新会话、当前用户和退出。
- 创建孩子、通过孩子 UUID 绑定、列出当前账号已绑定孩子。
- 今日／规划任务：按日期查询、新建、批量写入 Agent 规划、编辑、完成／恢复、删除。
- 错题：新建、筛选、编辑、掌握／恢复、删除、来源任务校验。
- 私有错题照片：签名上传地址、5 分钟签名读取 URL、删除错题时清理图片。
- 统一错误、CORS、256 KB JSON 限制、安全响应头、Zod 校验和 `X-Request-Id`。
- 相似题接口保留，未配置真实供应商时返回 501。

账号为 3–32 位字母、数字或下划线，以字母或数字开头，并统一转换为小写。密码只要求非空，确认密码必须一致。注册不需要手机号、真实邮箱或短信服务。后端用保留的 `.invalid` 域名创建 Supabase Auth 内部身份；6 位及以上密码保持原有 Supabase 登录方式，1–5 位密码通过服务端 HMAC 派生为内部凭据，原始短密码不会写入数据库或日志。

**权限边界**：所有孩子业务接口都需要 Bearer Access Token，并检查 `user_children`。仅知道 UUID 但未绑定的账号得到 403；绑定同一孩子的家长与老师共享同一份数据。当前按需求允许通过 UUID 直接绑定，因此只应把 UUID 分享给可信任的人。

## 1. 准备 Supabase

1. 在 Supabase Dashboard 创建项目并保存数据库密码。
2. 在 SQL Editor 依次执行：
   - `migrations/001_initial_schema.sql`
   - `migrations/002_private_question_images.sql`
   - `migrations/003_account_password_auth.sql`
3. 在 Authentication / Providers 保持 **Email** 启用，用于账号对应的内部 Auth 身份；不需要启用 Phone 或配置短信服务商。注册由服务端 Admin API 创建已确认身份，不会向 `.invalid` 地址发送邮件。
4. 在 Project Settings / API 获取：
   - Project URL
   - anon key 或新版 publishable key
   - service role key 或新版 secret key（只能放服务端）

迁移创建 `users`、`children`、`user_children`、`tasks`、`questions`、`task_question_links`。业务表启用 RLS，且不为 `anon` / `authenticated` 添加直读策略；Hono 使用服务端 secret key 访问 PostgREST，并在应用层逐请求检查孩子绑定。

`question-images` 为私有桶，单文件上限 10 MB，仅允许 JPEG、PNG、WebP 和 HEIC。前端使用签名 URL 直接 PUT 上传，不经过 Vercel 函数请求体。

## 2. 本地启动

要求 Node.js 22 或更高版本。

```bash
cd server
npm install
cp .env.example .env
```

填写：

```bash
PORT=3001
APP_TIMEZONE=Asia/Shanghai
ALLOWED_ORIGINS=http://localhost:7100,http://localhost:8081
SUPABASE_URL=https://你的项目.supabase.co
SUPABASE_ANON_KEY=你的anon或publishable密钥
SUPABASE_SERVICE_ROLE_KEY=你的service_role密钥
```

启动与检查：

```bash
npm run dev
curl http://localhost:3001/health
```

`remoteConfigured: true` 只表示环境变量齐全；健康检查不会伪造数据库连接状态。没有 Supabase 凭据时，基础检查可运行，认证与业务接口会明确返回 503。

前端根目录 `.env` 配置 `EXPO_PUBLIC_API_URL=http://localhost:3001` 并重启 Expo，即进入云端登录流程。

## 3. 测试

```bash
cd server
npm run check
```

测试使用可替换的服务适配层，不需要云端凭据，覆盖健康检查、参数校验、CORS、账号小写标准化、确认密码、未登录 401、未绑定 403、UUID 绑定、跨账号共享任务、完成时间、批量规划、错题复习状态和签名上传。

这些测试不能替代真实 Supabase 集成验收。配置云端后，应使用两个测试账号完成一次“账号 A 创建孩子 → 账号 B 通过 UUID 绑定 → B 看到 A 的任务与错题”的端到端检查。

### 真实 Supabase 云端验收

在本地 `.env` 填写两个专用的 `CLOUD_TEST_ACCOUNT_A/B` 和随机生成的 `CLOUD_TEST_PASSWORD_A/B`。这些值不要提交到 Git，也不需要手机验证码。

```bash
cd server
npm run test:cloud
```

该命令通过真实 Hono 路由和 Supabase 网络接口验证：双账号注册／密码登录、未登录 401、未绑定 403、UUID 绑定、跨账号共享任务、来源任务关联错题，以及私有照片签名上传、读取和内容一致性。结束后会删除测试照片、孩子、级联业务数据及测试 Auth 用户。

`test:cloud` 独立于普通 `npm test`，不会在无云端凭据的开发或 CI 环境中自动运行。

## 4. API 契约

成功响应为 `{ "data": ... }`，失败为 `{ "error": { "code", "message", "details?" } }`。

### 认证

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/v1/auth/register` | 账号、非空密码、确认密码、可选称呼；成功直接返回会话 |
| POST | `/v1/auth/login` | 账号＋密码，返回会话 |
| POST | `/v1/auth/refresh` | 使用 refresh token 换新会话 |
| GET | `/v1/auth/me` | 当前用户与已绑定孩子 |
| POST | `/v1/auth/logout` | 撤销当前会话 |

账号统一转换为小写，重复注册返回 409。Access Token 放在 `Authorization: Bearer <token>`。

### 孩子

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/v1/children` | 当前账号的孩子列表 |
| POST | `/v1/children` | 创建孩子并自动以家长身份绑定 |
| POST | `/v1/children/bind` | 通过 `childId` UUID 和 `role` 绑定 |

### 全局学习监控

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/v1/monitor/overview?from=YYYY-MM-DD&to=YYYY-MM-DD` | 汇总当前账号全部已绑定孩子；默认覆盖过去 6 天至未来 7 天，单次最多 62 天 |

响应包含全局今日／周期统计、每个孩子的今日与每日任务、完成率、预计／已完成分钟数，以及错题掌握和到期回顾数量。分钟数来自任务预计时长，不代表真实计时。监控路由要求 Bearer Access Token，孩子范围来自服务端绑定关系，客户端不能传入任意孩子 UUID 越权读取。

### 今日与规划

以下路径均以 `/v1/children/:childId` 开头：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/tasks?from=YYYY-MM-DD&to=YYYY-MM-DD` | 日期范围查询 |
| POST | `/tasks` | 创建任务，支持客户端 UUID 保证身份明确 |
| POST | `/tasks/bulk` | 一次写入最多 500 项 Agent 规划 |
| PATCH | `/tasks/:taskId` | 编辑或完成／恢复，完成时间由服务端写入 |
| DELETE | `/tasks/:taskId` | 删除任务 |

### 错题与私有图片

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/questions` | 错题列表，支持科目与掌握状态筛选 |
| POST | `/questions` | 创建错题，自动计算次日复习日期 |
| PATCH | `/questions/:questionId` | 编辑、掌握／恢复、关联私有图片路径 |
| DELETE | `/questions/:questionId` | 删除错题并清理图片 |
| POST | `/questions/:questionId/image-upload` | 创建签名上传地址 |
| GET | `/questions/:questionId/image-url` | 获取 5 分钟有效的签名读取 URL |
| POST | `/similar-questions` | 相似题预留，当前返回 501 |

## 5. Vercel 部署

```bash
cd server
npx vercel login
npx vercel link
npx vercel dev
```

在 Vercel Settings / Environment Variables 配置：

```text
APP_TIMEZONE=Asia/Shanghai
ALLOWED_ORIGINS=https://你的正式前端域名
SUPABASE_URL
SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
```

也可用 CLI 逐项执行 `npx vercel env add <名称> production`。Preview 与 Production 应分别配置对应前端来源。

```bash
npx vercel deploy
npx vercel --prod
```

Supabase 迁移与 `test:cloud` 云端验收可在本地完成；Vercel 登录、项目链接和生产部署仍需账号授权。上线前先通过两个测试账号的权限验收，并检查注册频率限制与 Vercel 用量。

## 运维边界

- 当前是服务端确认后更新，不是离线冲突同步系统；本机数据与云端数据分模式保存，不会自动合并。
- 单个学生场景直接读取当前孩子全部任务与错题；数据增长后可增加分页和增量同步。
- 多表关联写入使用 Supabase SDK，批量任务主体为单条 insert；极高并发场景可进一步改为 Postgres RPC 事务。
- 真实相似题、联网检索和 AI 密钥只能放服务端，仍需选择供应商后启用。
