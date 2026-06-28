const OFFICIAL_WILAYAS = [
  'Adrar', 'Chlef', 'Laghouat', 'Oum El Bouaghi', 'Batna', 'Béjaïa', 'Biskra', 'Béchar', 'Blida',
  'Bouira', 'Tamanrasset', 'Tébessa', 'Tlemcen', 'Tiaret', 'Tizi Ouzou', 'Alger', 'Djelfa', 'Jijel',
  'Sétif', 'Saïda', 'Skikda', 'Sidi Bel Abbès', 'Annaba', 'Guelma', 'Constantine', 'Médéa',
  'Mostaganem', "M'Sila", 'Mascara', 'Ouargla', 'Oran', 'El Bayadh', 'Illizi', 'Bordj Bou Arréridj',
  'Boumerdès', 'El Tarf', 'Tindouf', 'Tissemsilt', 'El Oued', 'Khenchela', 'Souk Ahras', 'Tipaza',
  'Mila', 'Aïn Defla', 'Naâma', 'Aïn Témouchent', 'Ghardaïa', 'Relizane', 'Timimoun',
  'Bordj Badji Mokhtar', 'Ouled Djellal', 'Béni Abbès', 'In Salah', 'In Guezzam', 'Touggourt',
  'Djanet', "El M'Ghair", 'El Meniaa',
];

const WILAYA_ALIASES = {
  ainsalah: 'In Salah',
  elmenia: 'El Meniaa',
};

const CANON_WILAYA = new Map(
  OFFICIAL_WILAYAS.map((wilaya) => [normalizeToken(wilaya), wilaya]),
);

for (const [alias, label] of Object.entries(WILAYA_ALIASES)) {
  CANON_WILAYA.set(alias, label);
}

const COLUMN_ALIASES = {
  date: ['datecommande', 'date', 'orderdate', 'datedecommande', 'datedachat'],
  wilaya: ['wilaya', 'region', 'territory', 'territoire', 'zone'],
  amount: ['montantda', 'montant', 'amount', 'revenue', 'ca', 'total'],
  orderId: ['idcommandeanon', 'idcommande', 'commande', 'orderid', 'order'],
  clientId: ['idclient', 'clientid', 'customerid', 'customer', 'client'],
  quantity: ['quantite', 'quantity', 'qte', 'units', 'unites'],
  category: ['categorieproduit', 'categorie', 'category', 'famille'],
  status: ['statutcommande', 'statut', 'status'],
  validMoney: ['isvalidmonetary', 'validmonetary', 'montantvalide'],
  invalidWilaya: ['flagwilayainvalide', 'wilayainvalide'],
};

const VALID_STATUSES = new Set([
  'terminee',
  'enlivraisonparnoest',
  'enlivraison',
]);

const FEATURE_NAMES = [
  'revenueCurrent',
  'revenuePrevious',
  'deltaOneMonth',
  'averageRevenue3',
  'momentumThreeMonth',
  'shareCurrent',
  'ordersCurrent',
  'clientsCurrent',
  'unitsCurrent',
  'averageBasket',
  'categoryBreadth',
  'clientDelta',
  'orderDelta',
  'activeMonthsTrailing',
];

export function buildMarketIntelligence(csvText) {
  const records = parseDelimitedText(csvText);
  const { transactions, rejectedRows, schema } = normalizeTransactions(records);
  if (transactions.length < 24) {
    throw new Error(
      "Le fichier ne contient pas assez de lignes exploitables. Chargez un CSV transactions avec au moins 24 lignes valides.",
    );
  }

  const marketData = aggregateTransactions(transactions);
  const samples = buildTrainingSamples(marketData.seriesByWilaya);
  if (samples.training.length < 10 || samples.scoring.length < 3) {
    throw new Error(
      "Le fichier ne couvre pas assez d'historique par wilaya. Il faut plusieurs mois et au moins 3 wilayas actives pour entraîner le modèle.",
    );
  }

  const holdoutSplit = buildHoldoutSplit(samples.training);
  const holdoutModel = trainRidgeModel(holdoutSplit.training);
  const diagnostics = evaluateModel(holdoutModel, holdoutSplit.test);
  const finalModel = trainRidgeModel(samples.training);
  const ranking = scoreWilayas(finalModel, samples.scoring, marketData.globalStats.maxMonthlyRevenue);

  if (!ranking.length) {
    throw new Error("Le modèle n'a pas trouvé de wilayas scorables dans ce fichier.");
  }

  return {
    fileSummary: {
      acceptedRows: transactions.length,
      rejectedRows,
      wilayas: marketData.wilayaNames.length,
      months: marketData.months.length,
      revenue: marketData.globalStats.totalRevenue,
      schema,
    },
    model: {
      type: 'Ridge Regression',
      target: 'Hausse de revenu du mois suivant',
      trainingSamples: samples.training.length,
      scoredWilayas: ranking.length,
      features: FEATURE_NAMES.length,
      diagnostics,
    },
    ranking,
    topTarget: ranking[0],
    generatedAt: new Date().toISOString(),
  };
}

function parseDelimitedText(text) {
  const normalizedText = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!normalizedText) {
    throw new Error('Le fichier est vide.');
  }

  const delimiter = detectDelimiter(normalizedText);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < normalizedText.length; index += 1) {
    const char = normalizedText[index];

    if (inQuotes) {
      if (char === '"') {
        if (normalizedText[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      continue;
    }

    if (char === delimiter) {
      row.push(field);
      field = '';
      continue;
    }

    if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      continue;
    }

    field += char;
  }

  row.push(field);
  rows.push(row);

  const nonEmptyRows = rows.filter((values) => values.some((value) => String(value).trim() !== ''));
  if (nonEmptyRows.length < 2) {
    throw new Error('Le CSV doit contenir un en-tête et des lignes de données.');
  }

  const headers = nonEmptyRows[0].map((value, index) => {
    const cleaned = String(value).trim();
    return index === 0 ? cleaned.replace(/^\uFEFF/, '') : cleaned;
  });

  return nonEmptyRows.slice(1).map((values) => {
    const record = {};
    headers.forEach((header, index) => {
      record[header] = String(values[index] ?? '').trim();
    });
    return record;
  });
}

function detectDelimiter(text) {
  const [header = ''] = text.split('\n');
  const counts = {
    ',': (header.match(/,/g) || []).length,
    ';': (header.match(/;/g) || []).length,
    '\t': (header.match(/\t/g) || []).length,
  };

  return Object.entries(counts).sort((left, right) => right[1] - left[1])[0][0] || ',';
}

function normalizeTransactions(records) {
  const headers = Object.keys(records[0] || {});
  const resolved = resolveColumns(headers);
  const missingRequired = ['date', 'wilaya', 'amount'].filter((field) => !resolved[field]);

  if (missingRequired.length) {
    throw new Error(
      `Colonnes manquantes : ${missingRequired.join(', ')}. Le fichier doit au minimum contenir une date, une wilaya et un montant.`,
    );
  }

  const transactions = [];
  let rejectedRows = 0;

  records.forEach((record, rowIndex) => {
    const dateValue = parseDateValue(record[resolved.date]);
    const wilayaValue = canonicalizeWilaya(record[resolved.wilaya]);
    const amount = parseNumericValue(record[resolved.amount]);
    const isValidMoney = resolved.validMoney ? parseBooleanValue(record[resolved.validMoney]) : null;
    const invalidWilaya = resolved.invalidWilaya ? parseBooleanValue(record[resolved.invalidWilaya]) : false;
    const statusValue = resolved.status ? normalizeToken(record[resolved.status]) : null;
    const quantity = resolved.quantity ? parseNumericValue(record[resolved.quantity]) : 0;

    const isAcceptedStatus = statusValue ? VALID_STATUSES.has(statusValue) : true;
    const isAcceptedMoney = isValidMoney !== null ? isValidMoney : amount > 0;

    if (!dateValue || !wilayaValue || invalidWilaya || !Number.isFinite(amount) || amount <= 0 || !isAcceptedMoney || !isAcceptedStatus) {
      rejectedRows += 1;
      return;
    }

    transactions.push({
      rowId: rowIndex,
      month: toMonthKey(dateValue),
      wilaya: wilayaValue,
      revenue: amount,
      orderId: resolved.orderId ? record[resolved.orderId] || `order-${rowIndex}` : `order-${rowIndex}`,
      clientId: resolved.clientId ? record[resolved.clientId] || `client-${rowIndex}` : `client-${rowIndex}`,
      units: Number.isFinite(quantity) ? quantity : 0,
      category: resolved.category ? record[resolved.category] || 'Inconnu' : 'Inconnu',
    });
  });

  return {
    transactions,
    rejectedRows,
    schema: {
      headers,
      resolvedColumns: resolved,
    },
  };
}

function resolveColumns(headers) {
  const normalizedHeaders = headers.map((header) => ({
    raw: header,
    normalized: normalizeToken(header),
  }));

  const resolved = {};
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    const directMatch = normalizedHeaders.find(({ normalized }) => aliases.includes(normalized));
    if (directMatch) {
      resolved[field] = directMatch.raw;
      continue;
    }

    const containsMatch = normalizedHeaders.find(({ normalized }) =>
      aliases.some((alias) => normalized.includes(alias)),
    );
    if (containsMatch) {
      resolved[field] = containsMatch.raw;
    }
  }

  return resolved;
}

function aggregateTransactions(transactions) {
  const wilayaNames = [...new Set(transactions.map((row) => row.wilaya))].sort();
  const monthRange = buildMonthRange(
    transactions.reduce((min, row) => (row.month < min ? row.month : min), transactions[0].month),
    transactions.reduce((max, row) => (row.month > max ? row.month : max), transactions[0].month),
  );

  const monthTotals = new Map(monthRange.map((month) => [month, 0]));
  const cellMap = new Map();
  const categoryMap = new Map();

  transactions.forEach((row) => {
    const cellKey = `${row.wilaya}::${row.month}`;
    if (!cellMap.has(cellKey)) {
      cellMap.set(cellKey, {
        revenue: 0,
        units: 0,
        orders: new Set(),
        clients: new Set(),
        categories: new Set(),
      });
    }

    const cell = cellMap.get(cellKey);
    cell.revenue += row.revenue;
    cell.units += row.units;
    cell.orders.add(row.orderId);
    cell.clients.add(row.clientId);
    cell.categories.add(row.category);

    monthTotals.set(row.month, (monthTotals.get(row.month) || 0) + row.revenue);

    if (!categoryMap.has(row.wilaya)) {
      categoryMap.set(row.wilaya, new Map());
    }
    const wilayaCategories = categoryMap.get(row.wilaya);
    wilayaCategories.set(row.category, (wilayaCategories.get(row.category) || 0) + row.revenue);
  });

  const seriesByWilaya = wilayaNames.map((wilaya) => {
    const overallCategory = topCategory(categoryMap.get(wilaya));
    const series = monthRange.map((month) => {
      const cell = cellMap.get(`${wilaya}::${month}`);
      const revenue = cell?.revenue || 0;
      const orders = cell?.orders.size || 0;
      const clients = cell?.clients.size || 0;
      const share = monthTotals.get(month) ? (revenue / monthTotals.get(month)) * 100 : 0;

      return {
        month,
        revenue,
        orders,
        clients,
        units: cell?.units || 0,
        averageBasket: orders ? revenue / orders : 0,
        categoryBreadth: cell?.categories.size || 0,
        share,
      };
    });

    return {
      name: wilaya,
      series,
      dominantCategory: overallCategory,
    };
  });

  return {
    months: monthRange,
    monthTotals,
    wilayaNames,
    seriesByWilaya,
    globalStats: {
      totalRevenue: transactions.reduce((sum, row) => sum + row.revenue, 0),
      maxMonthlyRevenue: Math.max(
        ...seriesByWilaya.flatMap((wilaya) => wilaya.series.map((point) => point.revenue)),
        0,
      ),
    },
  };
}

function buildTrainingSamples(seriesByWilaya) {
  const training = [];
  const scoring = [];

  seriesByWilaya.forEach((wilaya) => {
    const points = wilaya.series;
    if (points.length < 2) {
      return;
    }

    for (let index = 1; index < points.length - 1; index += 1) {
      const featureRow = buildFeatureRow(points, index);
      if (!featureRow) {
        continue;
      }

      const nextPoint = points[index + 1];
      training.push({
        wilaya: wilaya.name,
        month: points[index].month,
        features: featureRow.features,
        currentRevenue: points[index].revenue,
        nextRevenue: nextPoint.revenue,
        target: nextPoint.revenue - points[index].revenue,
      });
    }

    const latestFeature = buildFeatureRow(points, points.length - 1);
    if (!latestFeature) {
      return;
    }

    scoring.push({
      wilaya: wilaya.name,
      features: latestFeature.features,
      currentRevenue: latestFeature.point.revenue,
      currentShare: latestFeature.point.share,
      currentOrders: latestFeature.point.orders,
      currentClients: latestFeature.point.clients,
      currentUnits: latestFeature.point.units,
      currentCategories: latestFeature.point.categoryBreadth,
      previousRevenue: latestFeature.previousRevenue,
      averageRevenue3: latestFeature.averageRevenue3,
      momentumPct: latestFeature.momentumPct,
      dominantCategory: wilaya.dominantCategory,
      series: points,
    });
  });

  return { training, scoring };
}

function buildFeatureRow(points, index) {
  const point = points[index];
  const previous = points[index - 1];
  if (!point || !previous) {
    return null;
  }

  const lastThree = points.slice(Math.max(0, index - 2), index + 1);
  const previousWindow = points.slice(Math.max(0, index - 5), Math.max(0, index - 2));
  const activeMonthsTrailing = lastThree.filter((entry) => entry.revenue > 0).length;
  const averageRevenue3 = average(lastThree.map((entry) => entry.revenue));
  const previousAverage = previousWindow.length
    ? average(previousWindow.map((entry) => entry.revenue))
    : previous.revenue;

  if (
    point.revenue === 0 &&
    previous.revenue === 0 &&
    averageRevenue3 === 0 &&
    point.orders === 0 &&
    point.clients === 0
  ) {
    return null;
  }

  const deltaOneMonth = point.revenue - previous.revenue;
  const momentumPct = previous.revenue > 0 ? (deltaOneMonth / previous.revenue) * 100 : point.revenue > 0 ? 100 : 0;

  return {
    point,
    previousRevenue: previous.revenue,
    averageRevenue3,
    momentumPct,
    features: [
      point.revenue,
      previous.revenue,
      deltaOneMonth,
      averageRevenue3,
      averageRevenue3 - previousAverage,
      point.share,
      point.orders,
      point.clients,
      point.units,
      point.averageBasket,
      point.categoryBreadth,
      point.clients - previous.clients,
      point.orders - previous.orders,
      activeMonthsTrailing,
    ],
  };
}

function buildHoldoutSplit(samples) {
  const grouped = new Map();
  samples.forEach((sample) => {
    if (!grouped.has(sample.wilaya)) {
      grouped.set(sample.wilaya, []);
    }
    grouped.get(sample.wilaya).push(sample);
  });

  const training = [];
  const test = [];

  grouped.forEach((wilayaSamples) => {
    if (wilayaSamples.length >= 3) {
      test.push(wilayaSamples[wilayaSamples.length - 1]);
      training.push(...wilayaSamples.slice(0, -1));
      return;
    }

    training.push(...wilayaSamples);
  });

  return {
    training: training.length ? training : samples,
    test,
  };
}

function trainRidgeModel(samples) {
  const featureCount = FEATURE_NAMES.length;
  const means = Array(featureCount).fill(0);
  const deviations = Array(featureCount).fill(1);

  for (let featureIndex = 0; featureIndex < featureCount; featureIndex += 1) {
    const values = samples.map((sample) => sample.features[featureIndex]);
    means[featureIndex] = average(values);
    deviations[featureIndex] = standardDeviation(values) || 1;
  }

  const targetMean = average(samples.map((sample) => sample.target));
  const targetStd = standardDeviation(samples.map((sample) => sample.target)) || 1;

  const normalizedSamples = samples.map((sample) => ({
    ...sample,
    x: sample.features.map((value, index) => (value - means[index]) / deviations[index]),
    y: (sample.target - targetMean) / targetStd,
  }));

  let weights = Array(featureCount).fill(0);
  let bias = 0;
  const learningRate = 0.035;
  const lambda = 0.12;
  const iterations = 900;

  // Small standardized ridge regression trained in-browser keeps the dashboard self-contained.
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const gradientWeights = Array(featureCount).fill(0);
    let gradientBias = 0;

    normalizedSamples.forEach((sample) => {
      const prediction = dotProduct(weights, sample.x) + bias;
      const error = prediction - sample.y;
      gradientBias += error;
      sample.x.forEach((value, index) => {
        gradientWeights[index] += error * value;
      });
    });

    weights = weights.map((weight, index) =>
      weight - learningRate * ((gradientWeights[index] / normalizedSamples.length) + lambda * weight),
    );
    bias -= learningRate * (gradientBias / normalizedSamples.length);
  }

  return {
    means,
    deviations,
    targetMean,
    targetStd,
    weights,
    bias,
  };
}

function evaluateModel(model, samples) {
  if (!samples.length) {
    return {
      mae: null,
      rmse: null,
      directionalAccuracy: null,
    };
  }

  const predictions = samples.map((sample) => predictTarget(model, sample.features));
  const actuals = samples.map((sample) => sample.target);
  const mae = average(predictions.map((prediction, index) => Math.abs(prediction - actuals[index])));
  const rmse = Math.sqrt(
    average(predictions.map((prediction, index) => (prediction - actuals[index]) ** 2)),
  );
  const directionalAccuracy =
    (predictions.filter((prediction, index) => Math.sign(prediction) === Math.sign(actuals[index])).length /
      predictions.length) *
    100;

  return {
    mae,
    rmse,
    directionalAccuracy,
  };
}

function scoreWilayas(model, scoringRows, maxMonthlyRevenue) {
  return scoringRows
    .map((row) => {
      const rawPredictedUplift = predictTarget(model, row.features);
      const ceiling = Math.max(row.averageRevenue3 * 2.2, row.currentRevenue * 2, maxMonthlyRevenue * 0.75, 150_000);
      const predictedRevenue = clamp(row.currentRevenue + rawPredictedUplift, 0, ceiling);
      const predictedUplift = predictedRevenue - row.currentRevenue;
      const predictedGrowthPct = row.currentRevenue > 0 ? (predictedUplift / row.currentRevenue) * 100 : predictedRevenue > 0 ? 100 : 0;
      const confidence = buildConfidence(row, predictedUplift);
      const shareRunway = Math.max(0, 100 - row.currentShare);
      const opportunityScore = predictedUplift * (1 + shareRunway / 200);

      return {
        name: row.wilaya,
        currentRevenue: row.currentRevenue,
        predictedRevenue,
        predictedUplift,
        predictedGrowthPct,
        share: row.currentShare,
        momentumPct: row.momentumPct,
        confidence,
        clients: row.currentClients,
        orders: row.currentOrders,
        units: row.currentUnits,
        categories: row.currentCategories,
        dominantCategory: row.dominantCategory,
        opportunityScore,
        recommendation: buildRecommendation({
          predictedGrowthPct,
          share: row.currentShare,
          currentClients: row.currentClients,
          momentumPct: row.momentumPct,
        }),
        monthlyHistory: row.series.slice(-6).map((point) => ({
          month: point.month,
          revenue: point.revenue,
        })),
      };
    })
    .sort((left, right) => right.opportunityScore - left.opportunityScore);
}

function buildConfidence(row, predictedUplift) {
  const historyMonths = row.series.filter((point) => point.revenue > 0).length;
  const breadthScore = Math.min(row.currentCategories * 4, 20);
  const activityScore = Math.min(historyMonths * 3, 25);
  const stabilityPenalty = Math.min(Math.abs(row.momentumPct) / 4, 15);
  const upliftScore = predictedUplift > 0 ? 10 : 0;

  return clamp(Math.round(48 + breadthScore + activityScore + upliftScore - stabilityPenalty), 38, 92);
}

function buildRecommendation({ predictedGrowthPct, share, currentClients, momentumPct }) {
  if (predictedGrowthPct >= 20 && share <= 8) {
    return "Wilaya d'expansion : investir en acquisition locale avant que le marché ne se structure.";
  }
  if (predictedGrowthPct >= 10 && currentClients < 20) {
    return 'Wilaya à densifier : renforcer les campagnes terrain et le réseau revendeurs.';
  }
  if (momentumPct < 0 && predictedGrowthPct > 0) {
    return 'Wilaya à relancer : le potentiel repart si la pression marketing revient maintenant.';
  }
  if (predictedGrowthPct <= 0) {
    return 'Wilaya à surveiller : maintien léger, pas la prochaine cible prioritaire.';
  }
  return 'Wilaya à amplifier : capitaliser sur la traction actuelle avec une campagne de conversion ciblée.';
}

function predictTarget(model, features) {
  const normalized = features.map((value, index) => (value - model.means[index]) / model.deviations[index]);
  const zScore = dotProduct(model.weights, normalized) + model.bias;
  return zScore * model.targetStd + model.targetMean;
}

function buildMonthRange(startMonth, endMonth) {
  const months = [];
  const [startYear, startIndex] = startMonth.split('-').map(Number);
  const [endYear, endIndex] = endMonth.split('-').map(Number);
  const cursor = new Date(Date.UTC(startYear, startIndex - 1, 1));
  const last = new Date(Date.UTC(endYear, endIndex - 1, 1));

  while (cursor <= last) {
    months.push(`${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return months;
}

function topCategory(categoryRevenueMap) {
  if (!categoryRevenueMap || !categoryRevenueMap.size) {
    return 'Inconnu';
  }

  return [...categoryRevenueMap.entries()].sort((left, right) => right[1] - left[1])[0][0];
}

function parseDateValue(value) {
  if (!value) {
    return null;
  }

  const stringValue = String(value).trim();
  const isoMatch = stringValue.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return new Date(Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3])));
  }

  const frMatch = stringValue.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (frMatch) {
    return new Date(Date.UTC(Number(frMatch[3]), Number(frMatch[2]) - 1, Number(frMatch[1])));
  }

  const fallback = new Date(stringValue);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function parseNumericValue(value) {
  if (value === null || value === undefined || value === '') {
    return NaN;
  }

  const compact = String(value).trim().replace(/\s/g, '');
  const normalized = compact.includes(',') && !compact.includes('.')
    ? compact.replace(',', '.')
    : compact.replace(/,/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function parseBooleanValue(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const normalized = normalizeToken(value);
  if (['true', '1', 'yes', 'oui'].includes(normalized)) {
    return true;
  }
  if (['false', '0', 'no', 'non'].includes(normalized)) {
    return false;
  }
  return null;
}

function canonicalizeWilaya(value) {
  const key = normalizeToken(value);
  return CANON_WILAYA.get(key) || null;
}

function normalizeToken(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function toMonthKey(dateValue) {
  return `${dateValue.getUTCFullYear()}-${String(dateValue.getUTCMonth() + 1).padStart(2, '0')}`;
}

function average(values) {
  if (!values.length) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values) {
  if (values.length < 2) {
    return 0;
  }
  const mean = average(values);
  const variance = average(values.map((value) => (value - mean) ** 2));
  return Math.sqrt(variance);
}

function dotProduct(left, right) {
  return left.reduce((sum, value, index) => sum + value * right[index], 0);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
