import ExcelJS from 'exceljs';

export const runtime = 'nodejs';

export async function GET() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Guests');
  ws.columns = [
    { header: 'Name', key: 'name', width: 34 },
    { header: 'WhatsApp number', key: 'phone', width: 20 },
    { header: 'People', key: 'pax', width: 10 },
    { header: 'Group', key: 'group', width: 18 },
  ];
  ws.addRows([
    { name: 'Mr. & Mrs. Anil Sharma', phone: '9820012345', pax: 4, group: 'Groom side' },
    { name: 'श्रीमती सुनीता वर्मा एवं परिवार', phone: '9876501234', pax: 3, group: 'Bride side' },
    { name: 'શ્રી રમેશભાઈ પટેલ પરિવાર', phone: '9898012345', pax: 5, group: 'Friends' },
    { name: 'Mr. & Mrs. Joshi', phone: '9820099999', pax: 'With Family', group: 'Relatives' },
  ]);
  ws.getRow(1).font = { bold: true };
  ws.getColumn('phone').numFmt = '@'; // keep numbers as text so Excel does not change them
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="guest-list-sample.xlsx"',
    },
  });
}
