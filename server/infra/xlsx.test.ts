import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildXlsx, columnLetter, crc32, escapeXml, excelSerial } from './xlsx.js';

/** Lê as entradas do ZIP pelo diretório central e confere o CRC de cada uma. */
function unzip(file: Buffer): Map<string, string> {
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = file.readUInt16LE(end + 10);
  let pos = file.readUInt32LE(end + 16);
  const entries = new Map<string, string>();
  for (let i = 0; i < count; i += 1) {
    expect(file.readUInt32LE(pos)).toBe(0x02014b50);
    const crc = file.readUInt32LE(pos + 16);
    const size = file.readUInt32LE(pos + 20);
    const nameLength = file.readUInt16LE(pos + 28);
    const extraLength = file.readUInt16LE(pos + 30);
    const commentLength = file.readUInt16LE(pos + 32);
    const offset = file.readUInt32LE(pos + 42);
    const name = file.subarray(pos + 46, pos + 46 + nameLength).toString('utf8');
    expect(file.readUInt32LE(offset)).toBe(0x04034b50);
    const dataStart = offset + 30 + file.readUInt16LE(offset + 26) + file.readUInt16LE(offset + 28);
    const raw = inflateRawSync(file.subarray(dataStart, dataStart + size));
    expect(crc32(raw)).toBe(crc);
    entries.set(name, raw.toString('utf8'));
    pos += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

describe('xlsx', () => {
  it('crc32 e letras de coluna', () => {
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
    expect([0, 25, 26, 27, 701, 702].map(columnLetter)).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
  });

  it('datas viram número serial do Excel; formato inválido não', () => {
    expect(excelSerial('1900-03-01')).toBe(61);
    expect(excelSerial('2026-12-10')).toBe(46366);
    expect(excelSerial('2026-12-10 12:30')).toBeCloseTo(46366.520833, 5);
    expect(excelSerial('10/12/2026')).toBeNull();
  });

  it('escapa XML e remove caracteres de controle', () => {
    expect(escapeXml('A&B <c> "d"\u0001')).toBe('A&amp;B &lt;c&gt; &quot;d&quot;');
  });

  it('gera pacote válido com cabeçalho, tipos e texto que nunca vira fórmula', () => {
    const file = buildXlsx({
      name: 'Comissões',
      columns: [
        { header: 'Pedido', type: 'text', width: 10 },
        { header: 'Valor', type: 'money', width: 10 },
        { header: 'Data', type: 'date', width: 10 },
        { header: 'Quando', type: 'datetime', width: 10 },
      ],
      rows: [
        ['=HYPERLINK("x")', 10.5, '2026-12-10', '2026-12-10 12:30'],
        ['347455', null, null, null],
      ],
    });
    const entries = unzip(file);
    expect([...entries.keys()]).toEqual([
      '[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml',
    ]);
    const sheet = entries.get('xl/worksheets/sheet1.xml')!;
    expect(entries.get('xl/workbook.xml')).toContain('<sheet name="Comissões"');
    expect(sheet).toContain('<c r="A1" t="inlineStr" s="1"><is><t>Pedido</t></is></c>');
    expect(sheet).toContain('<c r="A2" t="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;x&quot;)</t></is></c>');
    expect(sheet).not.toContain('<f>');
    expect(sheet).toContain('<c r="B2" s="3"><v>10.5</v></c>');
    expect(sheet).toContain('<c r="C2" s="6"><v>46366</v></c>');
    expect(sheet).toMatch(/<c r="D2" s="7"><v>46366\.52083/);
    expect(sheet).toContain('<row r="3"><c r="A3" t="inlineStr"><is><t xml:space="preserve">347455</t></is></c></row>');
    expect(sheet).toContain('<autoFilter ref="A1:D3"/>');
  });
});
