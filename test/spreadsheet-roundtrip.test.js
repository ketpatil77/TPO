const test = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');

test('exported xlsx workbooks can be imported without losing typed cell values', async () => {
    const source = new ExcelJS.Workbook();
    const sheet = source.addWorksheet('Synthetic roster');
    sheet.addRow(['Student', 'Year', 'Eligible', 'Date']);
    sheet.addRow(['Example Student', 3, true, new Date('2026-01-20T00:00:00Z')]);

    const xlsx = await source.xlsx.writeBuffer();
    const imported = new ExcelJS.Workbook();
    await imported.xlsx.load(xlsx);

    const rows = imported.getWorksheet('Synthetic roster');
    assert.deepEqual(rows.getRow(1).values.slice(1), ['Student', 'Year', 'Eligible', 'Date']);
    assert.deepEqual(rows.getRow(2).values.slice(1), ['Example Student', 3, true, new Date('2026-01-20T00:00:00Z')]);
});
