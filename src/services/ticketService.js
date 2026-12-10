const DEFAULT_LINE_WIDTH = 42;

function sanitizeText(text) {
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function centerText(text, lineWidth) {
  const clean = sanitizeText(text);
  if (clean.length >= lineWidth) return clean.slice(0, lineWidth);
  const leftPad = Math.floor((lineWidth - clean.length) / 2);
  return ' '.repeat(leftPad) + clean;
}

function rightAlignText(text, lineWidth) {
  const clean = String(text ?? '');
  if (clean.length >= lineWidth) return clean.slice(0, lineWidth);
  return ' '.repeat(lineWidth - clean.length) + clean;
}

function formatLeftRight(left, right, lineWidth) {
  const r = String(right ?? '');
  const maxLeft = Math.max(lineWidth - r.length - 1, 1);
  const l = sanitizeText(left).slice(0, maxLeft);
  const spaces = Math.max(lineWidth - l.length - r.length, 1);
  return l + ' '.repeat(spaces) + r;
}

function wrapTextByWord(text, maxLength) {
  const width = Math.max(maxLength, 4);
  const words = sanitizeText(text).split(' ').filter(Boolean);
  if (words.length === 0) return [''];

  const lines = [];
  let current = '';

  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = '';
      }
      let remaining = word;
      while (remaining.length > width) {
        lines.push(remaining.slice(0, width));
        remaining = remaining.slice(width);
      }
      current = remaining;
      continue;
    }

    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > width) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }

  if (current) lines.push(current);
  return lines;
}

function getSaleColumns(lineWidth) {
  if (lineWidth <= 34) {
    // 58mm Font A (32 cols): 3 + 1 + 11 + 1 + 7 + 1 + 8 = 32
    return {
      qtyCol: 3,
      priceCol: 7,
      totalCol: 8,
      nameCol: Math.max(lineWidth - (3 + 7 + 8 + 3), 8),
    };
  }
  // 58mm Font B (42 cols): 4 + 1 + 18 + 1 + 8 + 1 + 9 = 42
  return {
    qtyCol: 4,
    priceCol: 8,
    totalCol: 9,
    nameCol: Math.max(lineWidth - (4 + 8 + 9 + 3), 10),
  };
}

function formatVentaTableHeader(lineWidth) {
  if (lineWidth >= 42) {
    // Muy similar al encabezado original: "Cant.  Producto      P.Unitario  Subtotal"
    const left = 'Cant. Producto';
    const right = 'P.Unitario  Subtotal';
    const gap = Math.max(lineWidth - left.length - right.length, 1);
    return `${left}${' '.repeat(gap)}${right}`.slice(0, lineWidth);
  }
  const { qtyCol, nameCol, priceCol, totalCol } = getSaleColumns(lineWidth);
  return (
    'Cnt'.slice(0, qtyCol).padEnd(qtyCol, ' ') +
    ' ' +
    'Producto'.slice(0, nameCol).padEnd(nameCol, ' ') +
    ' ' +
    'P.Unit'.slice(0, priceCol).padStart(priceCol, ' ') +
    ' ' +
    'Subtot'.slice(0, totalCol).padStart(totalCol, ' ')
  );
}

function formatSaleProductLines({
  quantityText,
  name,
  unitPrice,
  lineTotal,
  lineWidth,
}) {
  const { qtyCol, nameCol, priceCol, totalCol } = getSaleColumns(lineWidth);
  const wrappedName = wrapTextByWord(name, nameCol);

  const qtyCell = String(quantityText).slice(0, qtyCol).padEnd(qtyCol, ' ');
  const firstNameCell = wrappedName[0].padEnd(nameCol, ' ');
  const priceCell = Number(unitPrice).toFixed(2).padStart(priceCol, ' ');
  const totalCell = Number(lineTotal).toFixed(2).padStart(totalCol, ' ');

  const output = [`${qtyCell} ${firstNameCell} ${priceCell} ${totalCell}`];
  const indent = ' '.repeat(qtyCol + 1);
  for (let i = 1; i < wrappedName.length; i++) {
    output.push(`${indent}${wrappedName[i]}`);
  }
  return output;
}

const TicketService = {
  generateTicket(type, data, lineWidth = DEFAULT_LINE_WIDTH) {
    switch (type) {
      case 'resurtido':
        return this.generateResurtidoFromSales(data, lineWidth);
      case 'corte_caja':
        return this.generateCorteCajaTicket(data, lineWidth);
      case 'venta':
        return this.generateVentaTicket(data, lineWidth);
      default:
        console.error('Tipo de ticket no válido');
        return '';
    }
  },

  generateResurtidoFromSales(sales = [], lineWidth = DEFAULT_LINE_WIDTH) {
    const eqLine = '='.repeat(lineWidth);
    const dashLine = '-'.repeat(lineWidth);
    const qtyCol = 8;
    const nameCol = Math.max(lineWidth - qtyCol - 1, 10);

    const lines = [
      centerText('D. ARCOX   -  RESURTIDO', lineWidth),
      ...wrapTextByWord(`Fecha:  ${new Date().toLocaleString()}`, lineWidth),
      eqLine,
      formatLeftRight('Producto', 'Cantidad', lineWidth),
      dashLine,
    ];

    const productsMap = {};
    for (const sale of sales) {
      if (sale.status === 3) continue;
      for (const prod of sale.products || []) {
        if (!productsMap[prod.product_id]) {
          productsMap[prod.product_id] = {
            name: prod.product_name,
            quantity: 0,
          };
        }
        productsMap[prod.product_id].quantity += Number(prod.quantity) || 0;
      }
    }

    const productsList = Object.values(productsMap);
    for (const item of productsList) {
      const wrapped = wrapTextByWord(item.name, nameCol);
      const qtyStr = String(item.quantity).padStart(qtyCol, ' ');
      lines.push(`${wrapped[0].padEnd(nameCol, ' ')} ${qtyStr}`);
      for (let i = 1; i < wrapped.length; i++) {
        lines.push(`  ${wrapped[i]}`);
      }
    }

    lines.push(eqLine);
    return lines.join('\n');
  },

  generateCorteCajaTicket(
    seller,
    data = [],
    subtotal = 0,
    expenses = 0,
    total = 0,
    lineWidth = DEFAULT_LINE_WIDTH
  ) {
    const eqLine = '='.repeat(lineWidth);
    const dashLine = '-'.repeat(lineWidth);

    const lines = [
      centerText('DISTRIBUIDORA ARCOX', lineWidth),
      centerText('Corte de Caja', lineWidth),
      eqLine,
      ...wrapTextByWord(`Vendedor: ${seller || ''}`, lineWidth),
      ...wrapTextByWord(`Fecha:  ${new Date().toLocaleString()}`, lineWidth),
      eqLine,
      formatLeftRight('Venta', 'Total', lineWidth),
      dashLine,
    ];

    for (const sale of data) {
      let parsed = {};
      try {
        parsed = typeof sale.data === 'string' ? JSON.parse(sale.data) : sale;
      } catch (e) {
        parsed = {};
      }
      const label = `Venta ${sale.id}`;
      const amount = (parseFloat(parsed.total) || 0).toFixed(2);
      lines.push(formatLeftRight(label, amount, lineWidth));
    }

    lines.push(
      eqLine,
      `Total Ventas: ${Number(subtotal).toFixed(2)}`,
      `Total Gastos: ${Number(expenses).toFixed(2)}`,
      dashLine,
      `Efectivo Final: ${Number(total).toFixed(2)}`,
      eqLine,
      '¡Gracias por su trabajo!'
    );

    return lines.join('\n');
  },

  generateReportTicket(
    seller,
    data = [],
    subtotal = 0,
    expenses = 0,
    total = 0,
    totalCanceled = 0,
    lineWidth = DEFAULT_LINE_WIDTH
  ) {
    const eqLine = '='.repeat(lineWidth);
    const dashLine = '-'.repeat(lineWidth);
    const xLine = 'X'.repeat(lineWidth);
    const starLine = '*'.repeat(lineWidth);

    const lines = [
      centerText('DISTRIBUIDORA ARCOX', lineWidth),
      centerText('Reporte de ventas', lineWidth),
      eqLine,
      ...wrapTextByWord(`Vendedor: ${seller || ''}`, lineWidth),
      ...wrapTextByWord(`Fecha:  ${new Date().toLocaleString()}`, lineWidth),
      eqLine,
      formatLeftRight('Venta', 'Total', lineWidth),
      dashLine,
    ];

    data.forEach((sale) => {
      const isCancelled = sale.status === 3;
      const totalTxt = (parseFloat(sale.total) || 0).toFixed(2);

      if (isCancelled) {
        lines.push(
          xLine,
          ...wrapTextByWord(`Venta:${sale.sale_code}(CANCELADA)`, lineWidth),
          xLine
        );
      } else {
        lines.push(...wrapTextByWord(`Venta ${sale.sale_code}`, lineWidth));
      }

      (sale.products || []).forEach((product) => {
        const discount = Number(product.discount) || 0;
        const unitPrice = Number(product.price) || 0;
        const quantity = Number(product.quantity) || 0;
        const originalPrice = (unitPrice + discount).toFixed(2);
        const lineTotal = unitPrice * quantity;

        if (discount > 0) {
          lines.push(starLine);
        }

        const productLines = formatSaleProductLines({
          quantityText: discount > 0 ? `*${quantity}` : String(quantity),
          name: product.product_name,
          unitPrice,
          lineTotal,
          lineWidth,
        });
        lines.push(...productLines);

        if (discount > 0) {
          lines.push(`Precio base ${originalPrice}`, starLine);
        }
      });

      lines.push(
        rightAlignText(`Total: ${totalTxt}`, lineWidth),
        isCancelled ? xLine : dashLine
      );
    });

    lines.push(
      eqLine,
      formatLeftRight('Total Ventas:', Number(subtotal).toFixed(2), lineWidth),
      formatLeftRight('Total Gastos:', Number(expenses).toFixed(2), lineWidth),
      formatLeftRight('Canceladas:', Number(totalCanceled).toFixed(2), lineWidth),
      dashLine,
      formatLeftRight('Efectivo Final:', Number(total).toFixed(2), lineWidth),
      eqLine,
      '¡Gracias por su trabajo!'
    );

    return lines.join('\n');
  },

  generateReportDiscountsTicket(
    seller,
    data = [],
    subtotal = 0,
    expenses = 0,
    total = 0,
    lineWidth = DEFAULT_LINE_WIDTH
  ) {
    const eqLine = '='.repeat(lineWidth);
    const dashLine = '-'.repeat(lineWidth);
    let totalDesc = 0;

    const lines = [
      centerText('DISTRIBUIDORA ARCOX', lineWidth),
      centerText('Reporte de Descuentos', lineWidth),
      eqLine,
      ...wrapTextByWord(`Vendedor: ${seller || ''}`, lineWidth),
      ...wrapTextByWord(`Fecha:  ${new Date().toLocaleString()}`, lineWidth),
      eqLine,
    ];

    const filteredSales = data.filter((sale) =>
      (sale.products || []).some((p) => (Number(p.discount) || 0) > 0)
    );

    if (filteredSales.length === 0) {
      lines.push('No se aplicaron descuentos.');
    } else {
      filteredSales.forEach((sale) => {
        lines.push(
          ...wrapTextByWord(`Venta ${sale.sale_code}`, lineWidth),
          dashLine
        );

        (sale.products || [])
          .filter((p) => (Number(p.discount) || 0) > 0)
          .forEach((product) => {
            const discountNum = Number(product.discount) || 0;
            const finalPriceNum = Number(product.price) || 0;
            const originalPriceNum = finalPriceNum + discountNum;
            const qty = Number(product.quantity) || 0;
            const totalDiscountLine = discountNum * qty;
            const totalFinalLine = finalPriceNum * qty;

            totalDesc += totalDiscountLine;

            const wrappedName = wrapTextByWord(
              `*${qty}-${product.product_name}`,
              lineWidth
            );
            lines.push(
              ...wrappedName,
              `  ${originalPriceNum.toFixed(2)} - ${discountNum.toFixed(2)} = ${finalPriceNum.toFixed(2)}`,
              `  ${discountNum.toFixed(2)} X ${qty} = ${totalDiscountLine.toFixed(2)}`,
              rightAlignText(
                `${finalPriceNum.toFixed(2)} x ${qty} = ${totalFinalLine.toFixed(2)}`,
                lineWidth
              ),
              dashLine
            );
          });
      });
    }

    lines.push(
      eqLine,
      rightAlignText(`Total Descuentos:  ${totalDesc.toFixed(2)}`, lineWidth),
      eqLine,
      '¡Gracias por su trabajo!'
    );

    return lines.join('\n');
  },

  generateVentaTicket(
    seller,
    route,
    data = [],
    totalF = 0,
    cashReceived = 0,
    change = 0,
    sale_code = '',
    lineWidth = DEFAULT_LINE_WIDTH
  ) {
    const eqLine = '='.repeat(lineWidth);
    const dashLine = '-'.repeat(lineWidth);

    const lines = [
      centerText('DISTRIBUIDORA ARCOX', lineWidth),
      ...wrapTextByWord('Gerente: Manuel Arcos', lineWidth),
      ...wrapTextByWord('RFC. MOAM870216217', lineWidth),
      ...wrapTextByWord('Numero de contacto : 231-150-8427', lineWidth),
      eqLine,
      ...wrapTextByWord(`Fecha:  ${new Date().toLocaleString()}`, lineWidth),
      ...wrapTextByWord(`Vendedor: ${seller || ''}`, lineWidth),
      ...wrapTextByWord(`Ruta: ${route || ''}`, lineWidth),
      ...wrapTextByWord(`Venta: ${sale_code || ''}`, lineWidth),
      eqLine,
      formatVentaTableHeader(lineWidth),
      dashLine,
    ];

    for (const item of data) {
      const unitPrice =
        (Number(item.price) || 0) - (Number(item.discount) || 0);
      const qty = Number(item.quantity) || 0;
      const lineTotal = unitPrice * qty;

      lines.push(
        ...formatSaleProductLines({
          quantityText: String(qty),
          name: item.name,
          unitPrice,
          lineTotal,
          lineWidth,
        })
      );
    }

    lines.push(
      eqLine,
      rightAlignText(`Total:  ${Number(totalF).toFixed(2)}`, lineWidth),
      dashLine,
      rightAlignText(`Efectivo:  ${Number(cashReceived).toFixed(2)}`, lineWidth),
      rightAlignText(`Su Cambio: ${Number(change).toFixed(2)}`, lineWidth),
      dashLine,
      ...wrapTextByWord(
        'Una vez recibida la mercancía no se aceptan cambios ni devoluciones',
        lineWidth
      ),
      ...wrapTextByWord(
        'Este ticket no es una representación impresa de un CFDI',
        lineWidth
      )
    );

    return lines.join('\n');
  },
};

export default TicketService;
