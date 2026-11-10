import { INestApplication, Module } from '@nestjs/common';
import { applyStaticAssets } from './common/middleware/static.middleware';
import { ExtendModule } from './extend/extend.module';
import { ProjectModule } from './modules/project/project.module';
import { ViewModule } from './modules/view/view.module';

@Module({
  imports: [ExtendModule, ProjectModule, ViewModule],
})
export class ElpisModule {
  static configureStatic(app: INestApplication): void {
    applyStaticAssets(app);
  }
}
