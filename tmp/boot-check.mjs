process.env.PORT = '4599'
await import('../server.js')
setTimeout(() => {
  console.log('boot ok')
  process.exit(0)
}, 2000)
