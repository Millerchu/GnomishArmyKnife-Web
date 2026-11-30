import axios from 'axios'

// API 测试可提供自己的 adapter。漏 mock 的请求在连接前失败。
axios.defaults.adapter = async ({method, url}) => {
  throw new Error(`组件测试缺少请求 mock：${method?.toUpperCase()} ${url}`)
}
