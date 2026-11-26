(function (root) {
  "use strict";

  function createPDF(rentals) {
    const JsPDF = root.jspdf && root.jspdf.jsPDF;
    const D = root.SakilaDomain;

    if (!JsPDF) {
      throw new Error("No se pudo cargar jsPDF.");
    }

    if (!D || !Array.isArray(rentals) || rentals.length === 0) {
      throw new Error("No hay datos de alquiler para crear el comprobante.");
    }

    const pdf = new JsPDF({
      unit: "mm",
      format: "a4"
    });

    const width = pdf.internal.pageSize.getWidth();
    const height = pdf.internal.pageSize.getHeight();

    const total = rentals.reduce(
      (sum, rental) => sum + rental.totalCents,
      0
    );

    let y = 20;

    function addText(value, x = 16, size = 10, style = "normal") {
      pdf.setFont("helvetica", style);
      pdf.setFontSize(size);

      const lines = pdf.splitTextToSize(
        String(value ?? ""),
        width - x - 16
      );

      const needed = lines.length * 5 + 2;

      if (y + needed > height - 18) {
        pdf.addPage();
        y = 20;
      }

      pdf.text(lines, x, y);
      y += needed;
    }

    pdf.setProperties({
      title: "Comprobante de reserva - Club de Videos Sakila",
      subject: "Resumen de alquileres",
      author: "Club de Videos Sakila"
    });

    addText("CLUB DE VIDEOS SAKILA", 16, 18, "bold");
    addText("Comprobante de reserva", 16, 13);
    addText("Fecha de emisión: " + D.formatDate(D.dateKey()));

    y += 3;

    pdf.setDrawColor(180, 150, 95);
    pdf.line(16, y, width - 16, y);

    y += 8;

    rentals.forEach((rental, index) => {
      addText(
        `${index + 1}. ${rental.movie.title}`,
        16,
        12,
        "bold"
      );

      addText("Referencia: " + rental.id);
      addText("Días de préstamo: " + rental.days);
      addText("Fecha de inicio: " + D.formatDate(rental.startDate));
      addText("Fecha prevista de devolución: " + D.formatDate(rental.dueDate));
      addText("Importe: " + D.formatMoney(rental.totalCents));
      addText("Estado: " + (rental.returnedDate ? "Devuelta" : "Pendiente"));

      if (rental.returnedDate) {
        addText("Fecha de devolución: " + D.formatDate(rental.returnedDate));
      }

      if (rental.lateFeeCents !== null) {
        addText("Recargo simulado: " + D.formatMoney(rental.lateFeeCents));
      }

      y += 4;
    });

    if (y + 24 > height - 18) {
      pdf.addPage();
      y = 20;
    }

    pdf.setDrawColor(180, 150, 95);
    pdf.line(16, y, width - 16, y);

    y += 8;

    addText(
      "TOTAL DE LA RESERVA: " + D.formatMoney(total),
      16,
      13,
      "bold"
    );

    y += 4;

    addText(
      "Comprobante informativo de una demostración académica. No representa una factura ni confirma un cobro.",
      16,
      8
    );

    return pdf;
  }

  function safeName(value) {
    return String(value || "reserva")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "reserva";
  }

  root.SakilaReceipt = Object.freeze({
    createPDF,

    download(rentals) {
      const pdf = createPDF(rentals);

      const reference = rentals.length === 1
        ? rentals[0].id
        : `reserva-${rentals.length}-peliculas`;

      pdf.save(`sakila-${safeName(reference)}.pdf`);
    }
  });

})(window);