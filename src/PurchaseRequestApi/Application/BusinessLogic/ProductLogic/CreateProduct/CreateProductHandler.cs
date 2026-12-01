using Application.BusinessLogic.ProductLogic.DeleteProduct;
using Application.BusinessLogic.ProductLogic.Dto;
using Application.BusinessLogic.RequestLogic.Dto;
using Infrastructure.Database;
using Infrastructure.Database.Entities;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Shared;

namespace Application.BusinessLogic.ProductLogic.CreateProduct
{
    public class CreateProductHandler : IRequestHandler<CreateProductCommand, Result<ProductResDto>>
    {
        private readonly ILogger<CreateProductHandler> _logger;
        private readonly AppDbContext _dbContext;

        public CreateProductHandler(AppDbContext dbContext, ILogger<CreateProductHandler> logger)
        {
            _logger = logger;
            _dbContext = dbContext;
        }

        public async Task<Result<ProductResDto>> Handle(CreateProductCommand request, CancellationToken cancellationToken)
        {
            _logger.LogInformation("Creating a Product");

            var requestedTypeIds = request.dto.RequestTypeIds.Distinct().ToList();
            var requestTypes = await _dbContext.RequestTypes
                .Where(rt => requestedTypeIds.Contains(rt.Id))
                .ToListAsync(cancellationToken);

            if (requestedTypeIds.Count == 0 || requestTypes.Count != requestedTypeIds.Count)
            {
                var err = new Error(400, "Select at least one valid request type for this product.");
                _logger.LogError(err.ToString());
                return Result<ProductResDto>.Failure(err);
            }

            var product = new Product()
            {
                Id = Guid.NewGuid(),
                Name = request.dto.Name,
                Description = request.dto.Description,
                RequestType = requestTypes
            };

            await _dbContext.Products.AddAsync(product);
            await _dbContext.SaveChangesAsync();
            _logger.LogInformation("Product created successfuly");

            var data = new ProductResDto
            {
                Id = product.Id,
                Name = product.Name,
                Description = product.Description,
                RequestTypeIds = requestTypes.Select(rt => rt.Id).ToList()
            };

            return Result<ProductResDto>.Success(data);
        }
    }
}
