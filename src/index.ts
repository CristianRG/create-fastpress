#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import * as p from '@clack/prompts';
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { __project_dirname } from './utils';
import { existsSync, mkdirSync, copyFileSync, readdirSync, statSync } from 'fs';


const packageJson = JSON.parse(readFileSync(join(__project_dirname, '../package.json'), 'utf-8'));
const program = new Command();

const copyFolder = (src: string, dest: string, excludeFiles: string[] = []) => {
    if (!existsSync(dest)) {
        mkdirSync(dest);
    }

    const entries = readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
        // Skip excluded files
        if (excludeFiles.includes(entry.name)) {
            continue;
        }

        const srcPath = join(src, entry.name);
        const destPath = join(dest, entry.name);

        const stats = statSync(srcPath);
        if (stats.isDirectory()) {
            copyFolder(srcPath, destPath, excludeFiles);
        }
        else if (stats.isFile()) {
            copyFileSync(srcPath, destPath);
        }
    }

}

const getAdapterProvider = (adapterName: string): string => {
    const providerMap: Record<string, string> = {
        '@prisma/adapter-pg': 'postgresql',
        '@prisma/adapter-mariadb': 'mysql',
        '@prisma/adapter-better-sqlite3': 'sqlite'
    };
    return providerMap[adapterName] || 'sqlite';
}

const generateFastpressConfig = (adapterName: string): string => {
    const configs: Record<string, { import: string, className: string, config: string, docUrl: string }> = {
        '@prisma/adapter-pg': {
            import: 'import { PrismaPg } from "@prisma/adapter-pg";',
            className: 'PrismaPg',
            config: 'new PrismaPg({ connectionString: process.env["DATABASE_URL"] || "postgresql://user:password@localhost:5432/mydb" })',
            docUrl: 'https://www.prisma.io/docs/orm/core-concepts/supported-databases/postgresql#using-driver-adapters'
        },
        '@prisma/adapter-mariadb': {
            import: 'import { PrismaMariaDb } from "@prisma/adapter-mariadb";',
            className: 'PrismaMariaDb',
            config: `new PrismaMariaDb({
        host: process.env["DATABASE_HOST"] || "localhost",
        port: parseInt(process.env["DATABASE_PORT"] || "3306"),
        connectionLimit: 5,
    })`,
            docUrl: 'https://www.prisma.io/docs/orm/core-concepts/supported-databases/mysql#using-driver-adapters'
        },
        '@prisma/adapter-better-sqlite3': {
            import: 'import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";',
            className: 'PrismaBetterSqlite3',
            config: 'new PrismaBetterSqlite3({ url: process.env["DATABASE_URL"] || "file:./prisma/dev.db" })',
            docUrl: 'https://www.prisma.io/docs/orm/core-concepts/supported-databases/sqlite#using-driver-adapters'
        }
    };

    const adapterConfig = configs[adapterName];
    
    if (!adapterConfig) {
        // No adapter selected
        return `import { defineFastPressConfig } from "@cristianrg/fastpress";

export default defineFastPressConfig({
    server: {
        // Configure your Prisma adapter here
        // See: https://www.prisma.io/docs/orm/core-concepts/supported-databases
    }
})`;
    }

    return `import { defineFastPressConfig } from "@cristianrg/fastpress";
${adapterConfig.import}

// For more information about this adapter, visit:
// ${adapterConfig.docUrl}

export default defineFastPressConfig({
    server: {
        prismaAdapter: ${adapterConfig.config}
    }
})`;
}

const generateEnvFile = (adapterName: string): string => {
    const envConfigs: Record<string, string> = {
        '@prisma/adapter-pg': 'DATABASE_URL=postgresql://user:password@localhost:5432/mydb',
        '@prisma/adapter-mariadb': 'DATABASE_URL=mysql://user:password@localhost:3306/mydb',
        '@prisma/adapter-better-sqlite3': 'DATABASE_URL=file:./prisma/dev.db'
    };
    return envConfigs[adapterName] || 'DATABASE_URL=sqlite:./dev.db';
}

const createProject = async (projectName: string, adapter: { name: string, version: string }) => {
    const projectDir = join(process.cwd(), projectName);
    if (!existsSync(projectDir)) {
        mkdirSync(projectDir);
    } else {
        console.error(chalk.red(`Directory ${projectName} already exists. Please choose a different name or remove the existing directory.`));
        process.exit(1);
    }

    const templateDir = join(__project_dirname, '..', 'src', 'template');
    if (existsSync(templateDir) && statSync(templateDir).isDirectory()) {
        const files = readdirSync(templateDir);

        copyFolder(templateDir, projectDir, ['fastpress.config.ts', '.env']);
    } else {
        console.error(chalk.red('Template directory not found. Please ensure the template files are in place.'));
        process.exit(1);
    }

    const fastpressConfigPath = join(projectDir, 'fastpress.config.ts');
    const fastpressConfigContent = generateFastpressConfig(adapter.name);
    writeFileSync(fastpressConfigPath, fastpressConfigContent);

    const envPath = join(projectDir, '.env');
    const envContent = generateEnvFile(adapter.name);
    writeFileSync(envPath, envContent);

    const schemaPath = join(projectDir, 'prisma', 'schema.prisma');
    if (existsSync(schemaPath)) {
        const schemaContent = readFileSync(schemaPath, 'utf-8');
        const provider = getAdapterProvider(adapter.name);
        const updatedSchema = schemaContent.replace(
            /(datasource\s+db\s*\{[^}]*provider\s*=\s*)"[^"]+"/,
            `$1"${provider}"`
        );
        writeFileSync(schemaPath, updatedSchema);
    }

    const projectPackageJsonPath = join(projectDir, 'package.json');
    if (existsSync(projectPackageJsonPath)) {
        const projectPackageJson = JSON.parse(readFileSync(projectPackageJsonPath, 'utf-8'));
        projectPackageJson.dependencies['@cristianrg/fastpress'] = `^${packageJson.version}`;
        projectPackageJson.name = projectName;
        
        if (adapter.name !== 'none') {
            projectPackageJson.dependencies[adapter.name] = adapter.version;
        }
        
        writeFileSync(projectPackageJsonPath, JSON.stringify(projectPackageJson, null, 2));
    } else {
        console.error(chalk.red('package.json not found in the template. Please ensure the template files are in place.'));
        process.exit(1);
    }

    console.log(chalk.green(`Project ${projectName} created successfully!`));
    console.log(chalk.green(`Next steps:`));
    console.log(chalk.green(`1. Navigate to your project directory: cd ${projectName}`));
    console.log(chalk.green(`2. Install dependencies: npm install`));
    console.log(chalk.green(`3. Set up your database connection string in the .env file`));
    console.log(chalk.green(`4. Run Setup script to initialize the database: npm run setup`));
    console.log(chalk.green(`5. Start the development server: npm run dev`));
}

const createFastpress = async () => {
    console.log(chalk.green(`Welcome to Fastpress ${packageJson.version}!`));
    console.log(chalk.gray(`Current directory: ${process.cwd()}`));

    p.intro(chalk.green('Let\'s create your Fastpress project!'));

    const project = await p.group(
        {
            path: () =>
                p.text({
                    message: 'What is the name of your project?',
                    placeholder: 'my-fastpress-app',
                    validate: (value) => {
                        if (!value) return 'Project name is required';
                        if (value.includes(' ')) return 'Project name cannot contain spaces';
                    },
                }),
            type: ({ results }) =>
                p.select({
                    message: 'Select your prisma adapter',
                    options: [
                        { value: '@prisma/adapter-pg', label: 'PostgreSQL' },
                        { value: '@prisma/adapter-mariadb', label: 'MySQL/MariaDB' },
                        { value: '@prisma/adapter-better-sqlite3', label: 'SQLite' },
                        { value: 'none', label: 'Skip adapter setup' }
                    ]
                })
        },
        {
            onCancel: () => {
                p.cancel('Project creation cancelled.');
                process.exit(0);
            }
        }
    )

    p.outro(chalk.green(`Creating project ${project.path}${project.type !== 'none' ? ` with adapter ${project.type}` : ''}...`));
    await createProject(project.path, { name: project.type as string, version: 'latest' });
}

program
    .version(packageJson.version)
    .description('Create a new Fastpress project')
    .action(() => {
        createFastpress();
    });

if (process.argv.length === 2) {
    createFastpress();
} else {
    program.parse(process.argv);
}
