// ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'picu.comicjdog123.site',
      cwd: '/home/ubuntu/picu', // ← ABSOLUTE PATH
      script: 'frontend/node_modules/.bin/next',
      args: 'start -H 0.0.0.0 -p 4002',
      env: {
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'https://picu.comicjdog123.site',
      },
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
    },
  ],
};