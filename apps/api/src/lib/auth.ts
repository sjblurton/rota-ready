import type { Request } from 'express';
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';

export interface AuthConfig {
  keys: JWTVerifyGetKey;
  issuer: string;
  audience: string;
}

export function supabaseAuthConfig(supabaseUrl: string): AuthConfig {
  const issuer = new URL('/auth/v1', supabaseUrl).href;
  return {
    keys: createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)),
    issuer,
    audience: 'authenticated',
  };
}

export interface Identity {
  userId: string;
  email: string;
}

function bearerToken(req: Request): string | undefined {
  return /^Bearer (\S+)$/.exec(req.get('authorization') ?? '')?.[1];
}

async function verifiedPayload(token: string, config: AuthConfig) {
  const { payload } = await jwtVerify(token, config.keys, {
    issuer: config.issuer,
    audience: config.audience,
    algorithms: ['ES256', 'RS256'],
  });
  return payload;
}

export async function identify(req: Request, config: AuthConfig): Promise<Identity | undefined> {
  const token = bearerToken(req);
  if (!token) {
    return undefined;
  }
  let payload;
  try {
    payload = await verifiedPayload(token, config);
  } catch (error) {
    if (error instanceof errors.JOSEError && !(error instanceof errors.JWKSTimeout)) {
      return undefined;
    }
    throw error;
  }
  if (!payload.sub || typeof payload.email !== 'string') {
    return undefined;
  }
  return { userId: payload.sub, email: payload.email };
}
