import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __project_dirname = dirname(__filename);

export { __project_dirname };