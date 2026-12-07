import { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from './utils/db.js';

const DEFAULT_SCHOOL_YEAR = '2026/2027';

// Garante que a tabela existe para que a configuração funcione
// sem depender de migrações manuais na base de dados.
async function ensureTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS app_settings (
      id TEXT PRIMARY KEY DEFAULT 'default',
      school_year TEXT NOT NULL DEFAULT '2026/2027',
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const { method } = req;

  try {
    await ensureTable();

    switch (method) {
      case 'GET': {
        const { rows } = await sql`SELECT * FROM app_settings WHERE id = 'default' LIMIT 1`;
        if (rows.length === 0) {
          return res.status(200).json({
            id: 'default',
            schoolYear: DEFAULT_SCHOOL_YEAR,
            updatedAt: null
          });
        }
        return res.status(200).json({
          id: rows[0].id,
          schoolYear: rows[0].school_year,
          updatedAt: rows[0].updated_at
        });
      }

      case 'PUT': {
        const raw = req.body?.schoolYear;
        const schoolYear = typeof raw === 'string' ? raw.trim() : '';

        if (!/^\d{4}\/\d{4}$/.test(schoolYear)) {
          return res.status(400).json({
            error: 'O ano letivo deve ter o formato AAAA/AAAA (ex.: 2026/2027).'
          });
        }

        await sql`
          INSERT INTO app_settings (id, school_year, updated_at)
          VALUES ('default', ${schoolYear}, NOW())
          ON CONFLICT (id) DO UPDATE SET
            school_year = EXCLUDED.school_year,
            updated_at = NOW()
        `;

        return res.status(200).json({ id: 'default', schoolYear });
      }

      default:
        res.setHeader('Allow', ['GET', 'PUT']);
        return res.status(405).end(`Method ${method} Not Allowed`);
    }
  } catch (error: any) {
    console.error('Settings API error:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      detail: error.message
    });
  }
}
