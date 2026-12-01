import { TestBed } from '@angular/core/testing';
import { Lotacao } from './lotacao';

describe('Lotacao', () => {
  let service: Lotacao;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Lotacao);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
