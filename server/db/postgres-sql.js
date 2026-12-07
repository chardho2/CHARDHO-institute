/**
 * Convert the SQLite-flavoured SQL used by the API into PostgreSQL:
 * positional `?` placeholders become `$1…$n`, LIKE becomes ILIKE (SQLite LIKE
 * is case-insensitive for ASCII), and SQLite's NOCASE collation is removed.
 * Quoted strings and comments are copied verbatim.
 */
export function toPostgresSql(source) {
  let output = '';
  let placeholders = 0;
  let normal = '';
  let index = 0;

  const flush = () => {
    if (!normal) return;
    output += normal
      .replace(/\bLIKE\b/gi, 'ILIKE')
      .replace(/\bCOLLATE\s+NOCASE\b/gi, '');
    normal = '';
  };

  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];

    if (char === "'" || char === '"') {
      flush();
      const quote = char;
      let chunk = quote;
      index += 1;
      while (index < source.length) {
        const current = source[index];
        chunk += current;
        index += 1;
        if (current === quote) {
          if (source[index] === quote) {
            chunk += source[index];
            index += 1;
            continue;
          }
          break;
        }
      }
      output += chunk;
      continue;
    }

    if (char === '-' && next === '-') {
      flush();
      const end = source.indexOf('\n', index);
      if (end === -1) {
        output += source.slice(index);
        index = source.length;
      } else {
        output += source.slice(index, end + 1);
        index = end + 1;
      }
      continue;
    }

    if (char === '/' && next === '*') {
      flush();
      const end = source.indexOf('*/', index + 2);
      if (end === -1) {
        output += source.slice(index);
        index = source.length;
      } else {
        output += source.slice(index, end + 2);
        index = end + 2;
      }
      continue;
    }

    if (char === '?') {
      placeholders += 1;
      normal += `$${placeholders}`;
      index += 1;
      continue;
    }

    normal += char;
    index += 1;
  }

  flush();
  return output;
}

export default toPostgresSql;
