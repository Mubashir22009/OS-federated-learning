import React, { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';

interface QRCodeCardProps {
    patientId: string;
    patientName?: string;
}

export const QRCodeCard: React.FC<QRCodeCardProps> = ({ patientId, patientName }) => {
    const qrRef = useRef<HTMLDivElement>(null);
    // QR code points to frontend page (works with ngrok URL automatically)
    const frontendUrl = window.location.origin;
    const qrValue = `${frontendUrl}/doctor/patient-view/${patientId}`;

    const handleDownload = () => {
        const canvas = qrRef.current?.querySelector('canvas');
        if (canvas) {
            const link = document.createElement('a');
            link.download = `patient-qr-${patientId}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        }
    };

    const handlePrint = () => {
        const canvas = qrRef.current?.querySelector('canvas');
        if (canvas) {
            const printWindow = window.open('', '_blank');
            if (printWindow) {
                printWindow.document.write(`
          <html>
            <head>
              <title>Patient QR Code - ${patientName || patientId}</title>
              <style>
                body {
                  display: flex;
                  flex-direction: column;
                  align-items: center;
                  justify-content: center;
                  height: 100vh;
                  margin: 0;
                  font-family: Arial, sans-serif;
                }
                .container {
                  text-align: center;
                  padding: 20px;
                  border: 2px solid #0aa0eb;
                  border-radius: 16px;
                }
                h2 {
                  color: #0aa0eb;
                  margin-bottom: 10px;
                }
                p {
                  color: #607c8a;
                  font-size: 14px;
                  margin-top: 15px;
                }
                img {
                  margin: 20px 0;
                }
              </style>
            </head>
            <body>
              <div class="container">
                <h2>Nephronication</h2>
                <h3>Patient Health ID</h3>
                <img src="${canvas.toDataURL('image/png')}" alt="QR Code" />
                <p>${patientName ? `Patient: ${patientName}` : ''}</p>
                <p>ID: ${patientId}</p>
                <p>Scan at clinic check-in for instant profile access.</p>
              </div>
            </body>
          </html>
        `);
                printWindow.document.close();
                printWindow.print();
            }
        }
    };

    return (
        <div className="flex flex-col rounded-xl bg-gradient-to-br from-primary to-blue-600 p-6 text-white shadow-lg h-full">
            <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold">My Health ID</h3>
                <span className="material-symbols-outlined opacity-80">badge</span>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center gap-4">
                <div className="rounded-xl bg-white p-3 shadow-inner" ref={qrRef}>
                    <QRCodeCanvas
                        value={qrValue}
                        size={144}
                        level="H"
                        marginSize={0}
                        style={{ display: 'block' }}
                    />
                </div>
                <p className="text-center text-xs font-medium text-blue-100 opacity-90 max-w-[200px]">
                    Scan at clinic check-in for instant profile access.
                </p>
            </div>

            <div className="mt-6 flex gap-2">
                <button
                    onClick={handleDownload}
                    className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-white/20 hover:bg-white/30 py-2 text-xs font-bold backdrop-blur-sm transition-colors"
                >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                    Save
                </button>
                <button
                    onClick={handlePrint}
                    className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-white/20 hover:bg-white/30 py-2 text-xs font-bold backdrop-blur-sm transition-colors"
                >
                    <span className="material-symbols-outlined text-[16px]">print</span>
                    Print
                </button>
            </div>
        </div>
    );
};

export default QRCodeCard;
