import { defineConfig } from "vite";
export default defineConfig({server:{proxy:{"/health":"http://localhost:3000","/socket.io":{target:"http://localhost:3000",ws:true}}}});
