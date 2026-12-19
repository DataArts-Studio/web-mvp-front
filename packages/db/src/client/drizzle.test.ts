import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_POOL_MAX,
  checkDatabaseHealth,
  closeDatabase,
  getDatabase,
  isSupabaseSessionPoolerUrl,
  resolvePoolMax,
} from './drizzle';

// postgres 모듈 모킹 (실제 DB 연결 방지)
vi.mock('postgres', () => {
  const mockSql = vi.fn();
  const mockClient = Object.assign(mockSql, {
    end: vi.fn(),
  });
  return {
    default: vi.fn(() => mockClient),
  };
});

// drizzle 인스턴스 생성 시 전달된 옵션(logger 등)을 캡처해 검증한다.
vi.mock('drizzle-orm/postgres-js', () => ({
  drizzle: vi.fn((client, options) => ({
    execute: vi.fn().mockResolvedValue([{ health: 1 }]),
    _: { client },
    __options: options,
  })),
}));

describe('데이터베이스 연결 관리 (Database Connection)', () => {
  const originalEnv = process.env;
  beforeEach(async () => {
    vi.clearAllMocks();
    await closeDatabase();
    process.env = {
      ...originalEnv,
      SUPABASE_DB_URL: 'postgres://user:pass@localhost:5432/db',
      NODE_ENV: 'development',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('데이터베이스 연결 인스턴스는 싱글톤으로 유지되어야 한다', () => {
    const db1 = getDatabase();
    const db2 = getDatabase();
    expect(db1).toBeDefined();
    expect(db1).toBe(db2);
  });

  it('트랜잭션 풀러용 커넥션 풀 설정(max/idle/ssl/prepare)으로 클라이언트가 초기화되어야 한다', async () => {
    const postgres = (await import('postgres')).default;
    getDatabase();
    expect(postgres).toHaveBeenCalledWith(
      'postgres://user:pass@localhost:5432/db',
      expect.objectContaining({
        max: DEFAULT_POOL_MAX,
        idle_timeout: 20,
        connect_timeout: 30,
        ssl: 'require',
        prepare: false,
      })
    );
  });

  it('개발 환경에서는 쿼리 로거를 활성화한다', async () => {
    const { drizzle } = await import('drizzle-orm/postgres-js');
    getDatabase();
    expect(drizzle).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ logger: true })
    );
  });

  it('운영(Production) 환경에서는 쿼리 로거를 비활성화한다', async () => {
    process.env.NODE_ENV = 'production';
    const { drizzle } = await import('drizzle-orm/postgres-js');
    getDatabase();
    expect(drizzle).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ logger: false })
    );
  });

  it('데이터베이스 헬스 체크(Health Check)가 정상 동작해야 한다', async () => {
    const result = await checkDatabaseHealth();
    expect(result).toEqual([{ health: 1 }]);
  });

  it('데이터베이스 연결 종료 시 클라이언트의 end 메서드가 호출되어야 한다', async () => {
    const db = getDatabase();
    const client = (db as any)._.client;
    await closeDatabase();
    expect(client.end).toHaveBeenCalled();
  });

  it('DB_POOL_MAX 가 있으면 인스턴스당 연결 수로 쓴다', async () => {
    process.env.DB_POOL_MAX = '4';
    const postgres = (await import('postgres')).default;
    getDatabase();
    expect(postgres).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ max: 4 }));
  });

  it('세션 풀러 주소면 연결 문자열 없이 경고를 남긴다', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    process.env.SUPABASE_DB_URL =
      'postgres://user.ref:secret@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres';
    getDatabase();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).not.toContain('secret');
  });

  it('트랜잭션 풀러 주소면 경고하지 않는다', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    process.env.SUPABASE_DB_URL =
      'postgres://user.ref:secret@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres';
    getDatabase();
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('resolvePoolMax', () => {
  it('값이 없거나 비면 기본값을 쓴다', () => {
    expect(resolvePoolMax(undefined)).toBe(DEFAULT_POOL_MAX);
    expect(resolvePoolMax('')).toBe(DEFAULT_POOL_MAX);
    expect(resolvePoolMax('  ')).toBe(DEFAULT_POOL_MAX);
  });

  it('1 이상의 정수만 받는다', () => {
    expect(resolvePoolMax('1')).toBe(1);
    expect(resolvePoolMax('3')).toBe(3);
    expect(resolvePoolMax('0')).toBe(DEFAULT_POOL_MAX);
    expect(resolvePoolMax('-2')).toBe(DEFAULT_POOL_MAX);
    expect(resolvePoolMax('2.5')).toBe(DEFAULT_POOL_MAX);
    expect(resolvePoolMax('abc')).toBe(DEFAULT_POOL_MAX);
  });
});

describe('isSupabaseSessionPoolerUrl', () => {
  it('pooler 호스트의 5432 또는 포트 생략은 세션 풀러다', () => {
    expect(
      isSupabaseSessionPoolerUrl('postgres://u:p@aws-0-ap-northeast-2.pooler.supabase.com:5432/db')
    ).toBe(true);
    expect(
      isSupabaseSessionPoolerUrl('postgres://u:p@aws-0-ap-northeast-2.pooler.supabase.com/db')
    ).toBe(true);
  });

  it('트랜잭션 풀러, 직접 연결, 로컬 DB, 잘못된 주소는 아니다', () => {
    expect(
      isSupabaseSessionPoolerUrl('postgres://u:p@aws-0-ap-northeast-2.pooler.supabase.com:6543/db')
    ).toBe(false);
    expect(isSupabaseSessionPoolerUrl('postgres://u:p@db.abc.supabase.co:5432/db')).toBe(false);
    expect(isSupabaseSessionPoolerUrl('postgres://user:pass@localhost:5432/db')).toBe(false);
    expect(isSupabaseSessionPoolerUrl('not a url')).toBe(false);
  });
});
