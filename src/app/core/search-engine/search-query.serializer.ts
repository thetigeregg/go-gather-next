import {
  NumericField,
  NumericValue,
  QueryNode,
  SearchTerm,
  StatRatingField,
} from './search-query.model';

/**
 * Renders a `QueryNode` tree to the exact Pokemon GO search-bar syntax.
 *
 * The real search bar has no grouping/parentheses and no operator
 * precedence — `&` and `,` are just token separators scanned left to right,
 * so `X&+a,+b` is not "X AND (a OR b)" in any formal sense; it's literally
 * "X AND a", ",", "b" as the game's own tokenizer sees it. That's exactly
 * how the community writes these strings in practice (e.g. the previous
 * implementation's `!shiny&+raichu,+pikachu&!costume`), so the serializer
 * mirrors that flat, left-to-right structure rather than imposing a formal
 * boolean grammar the game itself doesn't have. `and`/`or` nodes may
 * therefore nest inside each other freely — nesting only changes where the
 * `&`/`,` separators land, not "meaning," since the game has no deeper
 * structure to preserve.
 */
export function serializeQuery(node: QueryNode): string {
  switch (node.kind) {
    case 'term':
      return serializeTerm(node.term);
    case 'not':
      return `!${serializeQuery(node.node)}`;
    case 'and':
      return node.nodes.map(serializeQuery).join('&');
    case 'or':
      return node.nodes.map(serializeQuery).join(',');
  }
}

function serializeNumericValue(value: NumericValue): string {
  if (typeof value === 'number') {
    return String(value);
  }

  const { min, max } = value;

  if (min !== undefined && max !== undefined) {
    return `${min}-${max}`;
  }

  if (min !== undefined) {
    return `${min}-`;
  }

  if (max !== undefined) {
    return `-${max}`;
  }

  throw new Error('Numeric range must specify at least one of min/max.');
}

const NUMERIC_FIELD_PREFIX: Record<NumericField, string> = {
  cp: 'cp',
  hp: 'hp',
  age: 'age',
  dex: '',
  distance: 'distance',
  year: 'year',
};

function serializeTerm(term: SearchTerm): string {
  switch (term.kind) {
    case 'name':
      return term.value;
    case 'family':
      return `+${term.value}`;
    case 'nickname':
      return `"${term.value}"`;
    case 'tag':
      return `#"${term.value}"`;
    case 'hasTag':
      return '#';
    case 'region':
      return term.value;
    case 'keyword':
      return term.value;
    case 'type':
      return term.value;
    case 'gender':
      return term.value;
    case 'size':
      return term.value;
    case 'raidOrigin':
      return term.value;
    case 'move':
      return `@${term.value}`;
    case 'moveType':
      return `@${term.value}`;
    case 'fastMoveType':
      return `@1${term.value}`;
    case 'chargedMoveType':
      return `@2${term.value}`;
    case 'secondChargedMoveType':
      return `@3${term.value}`;
    case 'weather':
      return '@weather';
    case 'special':
      return '@special';
    case 'weakAgainst':
      return `<${term.value}`;
    case 'superEffectiveAgainst':
      return `>${term.value}`;
    case 'numeric':
      return `${NUMERIC_FIELD_PREFIX[term.field]}${serializeNumericValue(term.value)}`;
    case 'statRating':
      return `${term.value}${STAT_RATING_FIELD_SUFFIX[term.field]}`;
    case 'appraisalStars':
      return `${term.value}*`;
    case 'buddyLevel':
      return `buddy${term.value}`;
    case 'megaLevel':
      return `mega${term.value}`;
    case 'raw':
      return term.value;
  }
}

const STAT_RATING_FIELD_SUFFIX: Record<StatRatingField, string> = {
  hp: 'hp',
  attack: 'attack',
  defense: 'defense',
};
