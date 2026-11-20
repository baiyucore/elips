import { BuiltinToolFactory } from '../tool.interface';
import serviceInvokeTool from './service-invoke.tool';

export const builtinTools: BuiltinToolFactory[] = [serviceInvokeTool];
