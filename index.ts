import { Command } from 'commander';
import mysql from 'mysql2/promise';
import { fakerES_MX as faker } from '@faker-js/faker';

const COLORS = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  red: '\x1b[31m',
  bold: '\x1b[1m',
};

const COLUMN_MAPPINGS: Record<string, () => string | number> = {
  name: () => faker.person.fullName(),
  first_name: () => faker.person.firstName(),
  last_name: () => faker.person.lastName(),
  username: () => faker.internet.username(),
  email: () => faker.internet.email(),
  phone: () => faker.phone.number().substring(0, 20),
  address: () => faker.location.streetAddress(),
  city: () => faker.location.city(),
  state: () => faker.location.state(),
  country: () => faker.location.country(),
  zip: () => faker.location.zipCode().substring(0, 10),
  postal_code: () => faker.location.zipCode().substring(0, 10),
  latitude: () => faker.location.latitude(),
  longitude: () => faker.location.longitude(),
  company: () => faker.company.name(),
  description: () => faker.lorem.paragraph(),
  bio: () => faker.lorem.sentence(),
  title: () => faker.lorem.sentence(),
  content: () => faker.lorem.paragraphs(),
  url: () => faker.internet.url(),
  website: () => faker.internet.url(),
  avatar: () => faker.image.avatar(),
  image: () => faker.image.url(),
  password: () => faker.internet.password(),
  token: () => faker.string.alphanumeric(64),
  uuid: () => faker.string.uuid(),
  ip: () => faker.internet.ip(),
  user_agent: () => faker.internet.userAgent(),
  price: () => faker.commerce.price(),
  amount: () => faker.commerce.price(),
  currency: () => faker.finance.currencyCode(),
  credit_card: () => faker.finance.creditCardNumber(),
  iban: () => faker.finance.iban(),
  bic: () => faker.finance.bic(),
  date: () => faker.date.recent().toISOString().split('T')[0] as string,
  created_at: () => faker.date.recent().toISOString().slice(0, 19).replace('T', ' '),
  updated_at: () => faker.date.recent().toISOString().slice(0, 19).replace('T', ' '),
  birthday: () => faker.date.birthdate().toISOString().split('T')[0] as string,
  color: () => faker.color.rgb(),
  status: () => faker.helpers.arrayElement(['active', 'inactive', 'pending', 'archived']),
};

interface ForeignKey {
  tableName: string;
  columnName: string;
  referencedTable: string;
  referencedColumn: string;
}

function generateValue(tableName: string, column: string, dataType: string, extra: string): string | number {
  if (extra.toLowerCase().includes('auto_increment')) return 0;

  const colLower = column.toLowerCase();
  const tableLower = tableName.toLowerCase();

  if (colLower === 'name' || colLower.includes('name')) {
    if (tableLower === 'productos' || tableLower === 'products') {
      return faker.commerce.productName();
    }
    if (tableLower === 'categorias' || tableLower === 'categories') {
      return faker.commerce.department();
    }
  }

  for (const [key, generator] of Object.entries(COLUMN_MAPPINGS)) {
    if (colLower.includes(key)) return generator();
  }

  switch (dataType.toLowerCase()) {
    case 'int':
    case 'integer':
    case 'bigint':
    case 'smallint':
    case 'tinyint':
    case 'mediumint':
      return faker.number.int({ min: 1, max: 10000 });
    case 'decimal':
    case 'numeric':
    case 'float':
    case 'double':
      return parseFloat(faker.commerce.price());
    case 'varchar':
    case 'char':
      return faker.lorem.words(3);
    case 'text':
    case 'mediumtext':
    case 'longtext':
      return faker.lorem.paragraph();
    case 'date':
      return faker.date.recent().toISOString().split('T')[0] as string;
    case 'datetime':
    case 'timestamp':
      return faker.date.recent().toISOString().slice(0, 19).replace('T', ' ');
    case 'time':
      return ((faker.date.recent().toISOString().split('T')[1] as string).split('.')[0] as string);
    case 'boolean':
    case 'bool':
      return faker.datatype.boolean() ? 1 : 0;
    case 'json':
      return JSON.stringify({ key: faker.lorem.word() });
    case 'uuid':
      return faker.string.uuid();
    default:
      return faker.lorem.word();
  }
}

function escapeValue(value: string | number): string {
  if (typeof value === 'number') return value.toString();
  return `'${value.toString().replace(/'/g, "''")}'`;
}

function topologicalSort(tables: string[], foreignKeys: ForeignKey[]): string[] {
  const graph = new Map<string, Set<string>>();
  const inDegree = new Map<string, number>();

  for (const table of tables) {
    graph.set(table, new Set());
    inDegree.set(table, 0);
  }

  for (const fk of foreignKeys) {
    if (tables.includes(fk.tableName) && tables.includes(fk.referencedTable)) {
      if (fk.tableName !== fk.referencedTable) {
        const deps = graph.get(fk.referencedTable);
        if (deps && !deps.has(fk.tableName)) {
          deps.add(fk.tableName);
          inDegree.set(fk.tableName, (inDegree.get(fk.tableName) || 0) + 1);
        }
      }
    }
  }

  const queue: string[] = [];
  for (const [table, degree] of inDegree.entries()) {
    if (degree === 0) queue.push(table);
  }

  const sorted: string[] = [];
  while (queue.length > 0) {
    const table = queue.shift()!;
    sorted.push(table);

    for (const dependent of graph.get(table) || []) {
      const newDegree = (inDegree.get(dependent) || 0) - 1;
      inDegree.set(dependent, newDegree);
      if (newDegree === 0) queue.push(dependent);
    }
  }

  return sorted;
}

const program = new Command();

program
  .name('db-seeder-cli')
  .description('CLI para seeding automático de bases de datos')
  .version('1.0.0');

program
  .command('init')
  .description('Inicializa la conexión a la base de datos MySQL y genera datos ficticios')
  .requiredOption('-h, --host <host>', 'Host de la base de datos')
  .requiredOption('-u, --user <user>', 'Usuario de la base de datos')
  .requiredOption('-p, --password <password>', 'Contraseña de la base de datos')
  .requiredOption('-d, --database <database>', 'Nombre de la base de datos')
  .option('-n, --records <number>', 'Número de registros a generar por tabla', '5')
  .action(async (options) => {
    console.log(`${COLORS.cyan}${COLORS.bold}Configuración de conexión MySQL:${COLORS.reset}`);
    console.log(`  Host:     ${options.host}`);
    console.log(`  Usuario:  ${options.user}`);
    console.log(`  Password: ${'*'.repeat(options.password.length)}`);
    console.log(`  Database: ${options.database}`);
    console.log('');

    let connection;
    try {
      connection = await mysql.createConnection({
        host: options.host,
        user: options.user,
        password: options.password,
        database: options.database,
      });

      console.log(`${COLORS.blue}Conectando a la base de datos...${COLORS.reset}`);

      const [columnRows] = await connection.query(
        `SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, DATA_TYPE, IS_NULLABLE, COLUMN_KEY, EXTRA
         FROM information_schema.columns
         WHERE TABLE_SCHEMA = ?
         ORDER BY TABLE_NAME, ORDINAL_POSITION`,
        [options.database]
      ) as [Record<string, string>[], unknown];

      const schema: Record<string, Array<Record<string, string>>> = {};
      for (const row of columnRows) {
        const table = row.TABLE_NAME as string;
        if (!schema[table]) schema[table] = [];
        schema[table].push({
          column: row.COLUMN_NAME as string,
          type: row.COLUMN_TYPE as string,
          dataType: row.DATA_TYPE as string,
          nullable: row.IS_NULLABLE as string,
          key: row.COLUMN_KEY as string,
          extra: row.EXTRA as string,
        });
      }

      const [fkRows] = await connection.query(
        `SELECT TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
         FROM information_schema.key_column_usage
         WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME IS NOT NULL`,
        [options.database]
      ) as [Record<string, string>[], unknown];

      const foreignKeys: ForeignKey[] = fkRows.map(row => ({
        tableName: row.TABLE_NAME as string,
        columnName: row.COLUMN_NAME as string,
        referencedTable: row.REFERENCED_TABLE_NAME as string,
        referencedColumn: row.REFERENCED_COLUMN_NAME as string,
      }));

      const tables = Object.keys(schema);
      const sortedTables = topologicalSort(tables, foreignKeys);

      console.log(`${COLORS.blue}Orden de inserción: ${sortedTables.join(' → ')}${COLORS.reset}`);
      console.log('');

      const recordsPerTable = parseInt(options.records, 10);
      const insertedIds: Record<string, number[]> = {};

      for (const table of sortedTables) {
        const columns = schema[table];
        if (!columns) continue;

        process.stdout.write(`${COLORS.yellow}⟳${COLORS.reset} Poblando tabla ${COLORS.bold}${table}${COLORS.reset}...`);

        const tableFKs = foreignKeys.filter(fk => fk.tableName === table);
        const insertableColumns = columns.filter(
          col => !(col.extra as string).toLowerCase().includes('auto_increment')
        );

        if (insertableColumns.length === 0) {
          console.log(` ${COLORS.yellow}⊘${COLORS.reset} Saltada (sin columnas insertables)`);
          continue;
        }

        const columnNames = insertableColumns.map(col => `\`${col.column as string}\``).join(', ');
        const valueSets: string[] = [];

        for (let i = 0; i < recordsPerTable; i++) {
          const values: string[] = [];
          for (const col of insertableColumns) {
            const colName = col.column as string;
            const fk = tableFKs.find(f => f.columnName === colName);

            const parentIds = fk ? insertedIds[fk.referencedTable] : undefined;
            if (fk && parentIds && parentIds.length > 0) {
              const randomId = parentIds[faker.number.int({ min: 0, max: parentIds.length - 1 })] as number;
              values.push(randomId.toString());
            } else {
              values.push(escapeValue(generateValue(table, colName, col.dataType as string, col.extra as string)));
            }
          }
          valueSets.push(`(${values.join(', ')})`);
        }

        const insertSQL = `INSERT INTO \`${table}\` (${columnNames}) VALUES ${valueSets.join(', ')}`;

        try {
          const [result] = await connection.query(insertSQL) as [{ insertId: number, affectedRows: number }, unknown];

          const ids: number[] = [];
          for (let i = 0; i < result.affectedRows; i++) {
            ids.push(result.insertId + i);
          }
          insertedIds[table] = ids;

          console.log(` ${COLORS.green}✓${COLORS.reset} ${COLORS.green}${recordsPerTable} registros insertados${COLORS.reset}`);
        } catch (err: any) {
          console.log(` ${COLORS.red}✗${COLORS.reset} ${COLORS.red}Error: ${err.message}${COLORS.reset}`);
        }
      }

      console.log('');
      console.log(`${COLORS.green}${COLORS.bold}✓ Seeding completado exitosamente${COLORS.reset}`);
    } catch (err: any) {
      console.error(`${COLORS.red}Error: ${err.message}${COLORS.reset}`);
      process.exit(1);
    } finally {
      await connection?.end();
    }
  });

program.parse();
