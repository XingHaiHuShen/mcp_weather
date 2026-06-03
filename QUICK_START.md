# 快速开始指南 🚀

## 1. 安装和启动

```bash
# 安装依赖
npm install

# 编译项目
npm run build

# 启动服务器
npm start
```

## 2. 测试功能

### 测试服务器状态
```bash
echo '{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "test-client", "version": "1.0.0"}}}' | node dist/index.js
```

### 测试天气查询
```bash
echo '{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "test-client", "version": "1.0.0"}}}
{"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "get-weather-by-address", "arguments": {"address": "Beijing"}}}' | node dist/index.js
```

### 测试坐标查询
```bash
echo '{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "test-client", "version": "1.0.0"}}}
{"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "get-weather-by-coordinates", "arguments": {"latitude": 39.9075, "longitude": 116.3972}}}' | node dist/index.js
```

## 3. 可用工具

1. **get-weather-by-address**: 根据地址获取天气
2. **get-forecast-by-address**: 根据地址获取天气预报
3. **get-current-location-weather**: 获取当前位置天气
4. **get-current-location-forecast**: 获取当前位置天气预报
5. **get-weather-by-coordinates**: 根据坐标获取天气
6. **geocode-address**: 地址解析

## 4. 在AI客户端中使用

将以下配置添加到你的AI客户端配置中：

```json
{
  "mcpServers": {
    "weather": {
      "command": "node",
      "args": ["/path/to/weather-mcp-server/dist/index.js"]
    }
  }
}
```

## 5. 注意事项

- 🌍 - 🌍 支持中文与英文地址查询：
  - 中文地址（如“北京”“北京市朝阳区”）会自动进行规范化/降级尝试（例如从区县降级到城市），并在必要时使用备用地理编码服务提升成功率
  - 若仍失败，建议改用英文/拼音（如 "Beijing"、"Chaoyang, Beijing"）或使用更粗粒度地址（如“北京”）
  - 可先使用工具 **geocode-address** 测试地址是否能解析到坐标
- 🔄 服务完全免费，无需API密钥
- 📡 需要网络连接访问Open-Meteo API
- 🌤️ 支持全球天气查询
- 📅 天气预报支持最多16天

## 6. 故障排除

如果遇到问题：
1. 检查网络连接
2. 确认Node.js版本 >= 18.0.0
3. 重新编译项目：`npm run build`
4. 查看错误日志获取详细信息 

## 7. 测试中文地址

在 MCP 客户端中调用：

- address: `北京市朝阳区`
- address: `北京`
- address: `上海市浦东新区`

如果解析失败，请尝试英文/拼音：`Chaoyang, Beijing` / `Beijing`。