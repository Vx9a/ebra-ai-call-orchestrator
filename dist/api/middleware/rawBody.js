export function rawBodyBuffer(req, _res, buf, encoding) {
    req.rawBody = buf ? buf.toString(encoding || 'utf8') : '';
}
