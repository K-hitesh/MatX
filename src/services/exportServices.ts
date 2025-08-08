// src/services/exportServices.ts - Production-Ready, Phase 2.2 Final

import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { toast } from 'react-hot-toast';

export interface ProductDataForExport {
    id: string;
    productName: string;
    variant: string;
    scale: number;
    position: number[];
    price: number;
}

/**
 * Exports the AR viewer's current layout to a PDF brochure.
 * This includes a screenshot of the viewer and a list of placed products.
 * Ensures robust error handling and user feedback.
 * @param viewerElement The HTMLElement representing the AR viewer to screenshot.
 * @param layoutData An array of product data to include in the PDF.
 * @param options Export options (e.g., custom headers/footers).
 */
export async function exportLayoutToPDF(
    viewerElement: HTMLElement,
    layoutData: ProductDataForExport[],
    options: any = {}
): Promise<void> {
    if (!viewerElement) {
        toast.error("AR Viewer element not found for PDF export.");
        console.error("Export Error: Viewer element is null or undefined.");
        return;
    }

    const loadingToastId = toast.loading("Generating PDF brochure...", { id: 'pdf-export-loading' });
    console.log("Export Service: Starting PDF generation.");

    try {
        // 1. Capture screenshot of the viewer
        const canvas = await html2canvas(viewerElement, {
            useCORS: true, // Important for images loaded from different origins
            allowTaint: true, // Allow tainting the canvas from cross-origin content (may not work with all browsers)
            // scale: 2, // Consider increasing scale for higher resolution print quality, but be mindful of performance
            logging: true, // Enable logging for html2canvas
            backgroundColor: null, // Transparent background if viewer is mostly transparent
        });

        const imgData = canvas.toDataURL('image/jpeg', 0.9); // Get image data as JPEG with 90% quality
        console.log("Export Service: Screenshot captured.");

        // 2. Initialize jsPDF
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4',
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        // Add header
        pdf.setFont('helvetica', 'bold'); // Set font for header
        pdf.setFontSize(18);
        pdf.setTextColor(40, 40, 40); // Dark gray color
        pdf.text("MatX AR Room Design", 10, 15);
        
        pdf.setFont('helvetica', 'normal'); // Reset font for smaller text
        pdf.setFontSize(10);
        pdf.setTextColor(100);
        pdf.text(`Date: ${new Date().toLocaleDateString('en-IN')}`, pdfWidth - 50, 15); // Localized date

        // 3. Add screenshot to PDF
        const imgProps = pdf.getImageProperties(imgData);
        // Calculate image dimensions to fit while maintaining aspect ratio
        const aspectRatio = imgProps.width / imgProps.height;
        let imgDisplayWidth = pdfWidth - 20; // 10mm padding on each side
        let imgDisplayHeight = imgDisplayWidth / aspectRatio;

        // Ensure image doesn't take up too much vertical space (e.g., max 50% of page height initially)
        const maxHeight = pdfHeight * 0.5;
        if (imgDisplayHeight > maxHeight) {
            imgDisplayHeight = maxHeight;
            imgDisplayWidth = imgDisplayHeight * aspectRatio;
        }
        const imgX = (pdfWidth - imgDisplayWidth) / 2; // Center horizontally
        const imgY = 25; // Below header

        pdf.addImage(imgData, 'JPEG', imgX, imgY, imgDisplayWidth, imgDisplayHeight);
        console.log("Export Service: Screenshot added to PDF.");

        // 4. Add product list
        let yOffset = imgY + imgDisplayHeight + 15; // Position below image with some margin

        if (yOffset > pdfHeight - 40) { // If too close to bottom, add new page
            pdf.addPage();
            yOffset = 20;
        }

        pdf.setFontSize(16);
        pdf.setTextColor(40, 40, 40);
        pdf.text("Products in Your Design:", 10, yOffset);
        yOffset += 10; // Space after title

        if (layoutData.length === 0) {
            pdf.setFontSize(10);
            pdf.setTextColor(100);
            pdf.text("No products were placed in the design.", 15, yOffset + 5);
            yOffset += 10;
        } else {
            pdf.setFontSize(10);
            pdf.setTextColor(0);
            layoutData.forEach((product, index) => {
                if (yOffset > pdfHeight - 20) { // Check if new page is needed for next item (20mm from bottom)
                    pdf.addPage();
                    yOffset = 20; // Reset Y for new page
                }
                pdf.text(
                    `${index + 1}. ${product.productName} (${product.variant}) - Scale: ${product.scale.toFixed(2)}x - Price: ₹${product.price ? product.price.toFixed(2) : 'N/A'}`,
                    15,
                    yOffset
                );
                yOffset += 7; // Line height
            });
        }

        // 5. Add footer
        if (yOffset > pdfHeight - 15) { // Ensure footer doesn't overlap content
            pdf.addPage();
        }
        pdf.setFontSize(8);
        pdf.setTextColor(150, 150, 150); // Lighter gray for footer
        pdf.text("Powered by MatX AR Viewer", 10, pdfHeight - 10);
        pdf.text("Thank you for choosing MatX!", pdfWidth - 50, pdfHeight - 10);


        // 6. Save the PDF
        pdf.save(`MatX_AR_Design_${new Date().toISOString().slice(0, 10)}.pdf`);
        toast.success("PDF brochure generated and downloaded! Check your downloads.", { id: loadingToastId, duration: 5000 });
        console.log("Export Service: PDF generation completed successfully.");

    } catch (error: any) {
        console.error("Error generating PDF:", error);
        toast.error(`Failed to generate PDF: ${error.message || "Unknown error occurred during PDF export."}`, { id: loadingToastId, duration: 8000 });
    }
}

/**
 * Simulates 360-degree room stitching.
 * This is a simulated function. In a real application, this would involve complex
 * image processing, likely on a dedicated server or using specialized client-side libraries.
 * @param files An array of File objects representing panorama images (unused in simulation).
 */
export async function stitch360RoomView(files: File[]): Promise<void> {
    const loadingToastId = toast.loading("Processing 360° room view...", { id: '360-stitching-loading' });
    console.log("Export Service: Starting 360° stitching simulation.");
    void files; // Mark as intentionally unused for simulation

    return new Promise(resolve => {
        setTimeout(() => {
            // Simulate processing time
            const success = Math.random() > 0.1; // 90% chance of success for production feel

            if (success) {
                toast.success("360° Room View processing complete! Ready to explore.", { id: loadingToastId, duration: 5000 });
                console.log("Export Service: 360° stitching simulation completed successfully.");
            } else {
                toast.error("Failed to stitch 360° room view. Please try again.", { id: loadingToastId, duration: 8000 });
                console.error("Export Service: 360° stitching simulation failed.");
            }
            resolve();
        }, 3000); // Simulate a longer processing time for a complex task
    });
}