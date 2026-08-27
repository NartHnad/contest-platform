import type { NextConfig } from 'next';
import path from 'node:path';
const nextConfig:NextConfig={poweredByHeader:false,output:'standalone',outputFileTracingRoot:path.join(process.cwd(),'../..'),async headers(){return[{source:'/(.*)',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'}]}]}};
export default nextConfig;
