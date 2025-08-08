// components/InvoiceButton.tsx
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Button } from './ui/button';
import { FileDown } from 'lucide-react';

const generateInvoicePDF = (order: any) => {
  const doc = new jsPDF();

  doc.setFontSize(16);
  doc.text('🧾 Invoice', 14, 20);
  doc.setFontSize(10);
  doc.text(`Order ID: ${order._id}`, 14, 28);
  doc.text(`Date: ${new Date(order.createdAt).toLocaleDateString()}`, 14, 34);
  doc.text(`Customer: ${order.customer?.name || 'N/A'}`, 14, 40);
  doc.text(`Email: ${order.customer?.email || 'N/A'}`, 14, 46);

  const tableData = order.items.map((item: any) => [
    item.product?.name || 'N/A',
    item.quantity,
    `₹${item.price.toFixed(2)}`,
    `₹${(item.quantity * item.price).toFixed(2)}`
  ]);

  autoTable(doc, {
    head: [['Product', 'Qty', 'Price', 'Subtotal']],
    body: tableData,
    startY: 55
  });

  const y = 65 + tableData.length * 10;
  doc.text(`Tax: ₹${order.tax || 0}`, 14, y + 10);
  doc.text(`Shipping: ₹${order.shipping || 0}`, 14, y + 16);
  doc.text(`Total: ₹${order.total || 0}`, 14, y + 22);

  doc.save(`Invoice_${order._id}.pdf`);
};

const InvoiceButton = ({ order }: { order: any }) => (
  <Button
    variant="outline"
    className="text-sm flex items-center gap-1"
    onClick={() => generateInvoicePDF(order)}
  >
    <FileDown className="w-4 h-4" /> Invoice
  </Button>
);

export default InvoiceButton;
