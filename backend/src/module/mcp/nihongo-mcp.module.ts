import { Module } from '@nestjs/common';
import { McpModule } from '@nestjs/mcp';
import { envConfig } from '../../config/env.config.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { OAuthMcpAccessService } from '../oauth/oauth-mcp-access.service.js';
import { McpToolsModule } from './mcp-tools.module.js';

@Module({
  imports: [
    McpToolsModule,
    McpModule.forRootAsync({
      imports: [OAuthModule],
      inject: [OAuthMcpAccessService],
      useFactory: (verifier: OAuthMcpAccessService) => {
        const resource = envConfig.oauth.resource;
        const hostname = new URL(resource).hostname;
        return {
          name: 'nihongo',
          version: '1.0.0',
          include: [McpToolsModule],
          http: { allowedHosts: [hostname], allowedOrigins: [hostname] },
          auth: {
            verifier,
            resource,
            authorizationServers: [envConfig.oauth.issuer],
            scopesSupported: ['content:read', 'content:write', 'market:read'],
          },
        };
      },
    }),
  ],
})
export class NihongoMcpModule {}
