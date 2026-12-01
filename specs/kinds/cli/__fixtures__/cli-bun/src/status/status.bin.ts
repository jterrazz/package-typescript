import process from 'node:process';

const [status = '0'] = process.argv.slice(2);
console.log(`Exiting with ${status}.`);
process.exit(Number(status));
