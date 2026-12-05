/**
 * Vyavastha ERP - PM2 Production Ecosystem Configuration
 * Supports native Windows Node.js execution without CMD wrapper overhead
 */
module.exports = {
  apps: [
    {
      name: "vyavastha-backend",
      cwd: "./backend",
      script: "start.cjs",
      interpreter: "node",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      env: {
        PYTHONUNBUFFERED: "1",
        PORT: 20203
      }
    },
    {
      name: "vyavastha-frontend",
      cwd: "./frontend",
      script: "./node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 20202",
      interpreter: "node",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "800M",
      env: {
        NODE_ENV: "production",
        PORT: 20202
      }
    }
  ]
};
