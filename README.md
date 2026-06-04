# DB Seeder CLI

CLI para seeding automático de bases de datos relacionales. Genera datos ficticios coherentes y los inserta respetando la integridad referencial.

## Instalación

```bash
npm install
```

## Uso

```bash
npx ts-node index.ts init -h <host> -u <user> -p <password> -d <database> [-n <records>]
```

### Opciones

| Opción | Descripción | Requerido |
|--------|-------------|-----------|
| `-h, --host` | Host de la base de datos | ✓ |
| `-u, --user` | Usuario de la base de datos | ✓ |
| `-p, --password` | Contraseña de la base de datos | ✓ |
| `-d, --database` | Nombre de la base de datos | ✓ |
| `-n, --records` | Número de registros por tabla (default: 5) | |

### Ejemplos

```bash
# Generar 5 registros por tabla
npx ts-node index.ts init -h localhost -u root -p secret -d mi_base_de_datos

# Generar 20 registros por tabla
npx ts-node index.ts init -h localhost -u root -p secret -d mi_base_de_datos -n 20
```

## Características

### Generación Inteligente de Datos

El CLI detecta automáticamente el tipo de dato y nombre de columna para generar datos coherentes:

- `email` → `faker.internet.email()`
- `name` → `faker.person.fullName()`
- `phone` → `faker.phone.number()`
- `created_at` → fechas recientes
- `int` → números aleatorios
- `varchar` → texto lorem ipsum

### Magic Feature: Integridad Referencial Automática

El CLI detecta automáticamente las llaves foráneas consultando `information_schema.key_column_usage` y construye un árbol de dependencias:

1. **Detección de Foreign Keys**: Consulta el schema de MySQL para identificar todas las relaciones entre tablas
2. **Orden Topológico**: Ordena las tablas para que las tablas padre se llenen primero (ej: `categories` antes que `products`)
3. **IDs Reales**: Rastrea los IDs generados en tablas padre y los usa como valores de FK en tablas hijo

Ejemplo:
```
Tablas: categories → products → order_items

Orden de inserción:
1. categories (sin dependencias)
2. products (FK → categories.id)
3. order_items (FK → products.id)
```

Esto garantiza que no haya errores de integridad referencial al insertar datos.

## Tecnologías

- TypeScript
- mysql2/promise
- @faker-js/faker
- commander
