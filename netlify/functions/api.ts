import serverless from 'serverless-http';
import { app } from '../../server.ts';

const sls = serverless(app);

export const handler = async (event: any, context: any) => {
  if (event && typeof event.path === 'string') {
    let cleanPath = event.path.replace(/^\/\.netlify\/functions\/api/, '') || '/';
    if (cleanPath !== '/' && !cleanPath.startsWith('/api/') && !cleanPath.startsWith('/uploads/')) {
      cleanPath = '/api' + (cleanPath.startsWith('/') ? '' : '/') + cleanPath;
    }
    event.path = cleanPath;
  }
  return sls(event, context);
};
